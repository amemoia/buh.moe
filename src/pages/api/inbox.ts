import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getTurnstileCredentials, sendDiscordWebhook, verifyTurnstile } from '../../lib/api';
import { getIpBlockSecret, hashIpAddress, matchesWordFilter, normalizeCountryCode, ubbToText } from '../../lib/inbox-utils';

export const prerender = false;

const redirect = (status: string) => new Response(null, {
    status: 303,
    headers: { Location: `/ask?status=${status}` },
});

async function sha256(value: string) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export const POST: APIRoute = async ({ request, locals }) => {
    const form = await request.formData();
    const honeypot = form.get('website');
    if (typeof honeypot === 'string' && honeypot.trim()) return redirect('sent');

    const nameValue = form.get('name');
    const messageValue = form.get('message');
    const token = form.get('cf-turnstile-response');

    if (
        typeof nameValue !== 'string' ||
        typeof messageValue !== 'string' ||
        typeof token !== 'string'
    ) {
        return redirect('invalid');
    }

    const name = nameValue.trim();
    const message = messageValue.trim();
    if (!message || name.length > 50 || message.length > 500) {
        return redirect('invalid');
    }

    const turnstile = getTurnstileCredentials(env.PUBLIC_TURNSTILE_SITE_KEY, env.TURNSTILE_SITE_SECRET);
    if (!turnstile.secret || !token) {
        console.error('Inbox submission requires a configured Turnstile secret and token.');
        return redirect('verification');
    }

    try {
        const { success, codes } = await verifyTurnstile(turnstile.secret, token);
        if (!success) {
            console.error('Turnstile verification failed:', codes);
            return redirect('verification');
        }
    } catch (error) {
        console.error('Turnstile verification request failed.', error);
        return redirect('verification');
    }

    const ip = request.headers.get('CF-Connecting-IP');
    const ipBlockSecret = getIpBlockSecret(env.IP_BLOCK_SECRET, import.meta.env.DEV);
    if (!ipBlockSecret) {
        console.error('IP_BLOCK_SECRET is not configured; IP blocking is unavailable.');
    }
    const ipHash = ip && ipBlockSecret ? await hashIpAddress(ip, ipBlockSecret) : null;
    if (ipHash) {
        const blocked = await env.DB.prepare(
            'SELECT 1 AS blocked FROM BlockedIPs WHERE ip_hash = ?',
        ).bind(ipHash).first();
        if (blocked) return redirect('sent');
    }

    const rateLimitKey = `rl:inbox:${await sha256(ip ?? 'unknown')}`;
    if (await env.SESSION.get(rateLimitKey)) return redirect('timeout');

    const { results: wordFilters } = await env.DB.prepare(
        'SELECT term FROM WordFilters',
    ).all<{ term: string }>();
    const messageText = ubbToText(message);
    const filtered = wordFilters.some(({ term }) => (
        matchesWordFilter(name, term) || matchesWordFilter(messageText, term)
    ));
    const cfRequest = request as Request & { cf?: { country?: unknown } };
    const countryCode = normalizeCountryCode(cfRequest.cf?.country);

    await env.DB.prepare(
        'INSERT INTO Inbox (kind, name, message, country_code, ip_hash, filtered) VALUES (?, ?, ?, ?, ?, ?)',
    ).bind('message', name || 'Anonymous', message, countryCode, ipHash, filtered ? 1 : 0).run();
    await env.SESSION.put(rateLimitKey, '1', { expirationTtl: 60 });

    if (env.DISCORD_WEBHOOK_ASKS) {
        const mentionUserId = /^\d{17,20}$/.test(env.DISCORD_UID ?? '')
            ? env.DISCORD_UID
            : null;
        const notification = {
            username: 'inbox',
            content: `${mentionUserId ? `<@${mentionUserId}> ` : ''}`,
            allowed_mentions: mentionUserId ? { users: [mentionUserId] } : { parse: [] },
            embeds: [{
                title: `${name || 'Anonymous'} sent a message`,
                url: 'https://buh.moe/ask/admin',
                description: message.length > 3900 ? `${message.slice(0, 3900)}…` : message,
                timestamp: new Date().toISOString(),
                color: 0xdc3545,
            }],
        };
        if (!mentionUserId) console.error('Discord inbox notification sent without a ping; DISCORD_UID is not configured.');
        locals.cfContext.waitUntil(
            sendDiscordWebhook(env.DISCORD_WEBHOOK_ASKS, notification).then((sent) => {
                if (!sent) console.error('Failed to send inbox notification.');
            }),
        );
    }

    return redirect('sent');
};
