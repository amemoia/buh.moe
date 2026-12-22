import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { adminCookie, createAdminSession } from '../../../lib/admin-session';
import { hashIpAddress } from '../../../lib/inbox-utils';

export const prerender = false;

function redirect(status: string, cookie?: string) {
    const headers = new Headers({ Location: `/ask/admin?status=${status}` });
    if (cookie) headers.set('Set-Cookie', cookie);
    return new Response(null, { status: 303, headers });
}

async function sha256(value: string) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
    return new Uint8Array(digest);
}

function timingSafeEqual(left: Uint8Array, right: Uint8Array) {
    if (left.length !== right.length) return false;
    let difference = 0;
    for (let index = 0; index < left.length; index += 1) {
        difference |= left[index] ^ right[index];
    }
    return difference === 0;
}

export const POST: APIRoute = async ({ request }) => {
    if (request.headers.get('Origin') !== new URL(request.url).origin) {
        return new Response('Forbidden', { status: 403 });
    }

    if (!env.ADMIN_PASS) return redirect('unconfigured');

    const form = await request.formData();
    const password = form.get('password');
    if (typeof password !== 'string' || password.length > 1024) return redirect('invalid');

    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const ipHash = await hashIpAddress(ip, env.ADMIN_PASS);
    const hour = Math.floor(Date.now() / 3_600_000);
    await env.DB.prepare('DELETE FROM AdminLoginAttempts WHERE hour < ?').bind(hour).run();

    const attempts = await env.DB.prepare(
        'SELECT fails FROM AdminLoginAttempts WHERE ip_hash = ? AND hour = ?',
    ).bind(ipHash, hour).first<{ fails: number }>();
    if ((attempts?.fails ?? 0) >= 10) return redirect('locked');

    const [submittedHash, expectedHash] = await Promise.all([sha256(password), sha256(env.ADMIN_PASS)]);
    const matches = timingSafeEqual(submittedHash, expectedHash);

    if (!matches) {
        await env.DB.prepare(`
            INSERT INTO AdminLoginAttempts (ip_hash, hour, fails)
            VALUES (?, ?, 1)
            ON CONFLICT(ip_hash) DO UPDATE SET hour = excluded.hour, fails = AdminLoginAttempts.fails + 1
        `).bind(ipHash, hour).run();
        return redirect('invalid');
    }

    await env.DB.prepare('DELETE FROM AdminLoginAttempts WHERE ip_hash = ?').bind(ipHash).run();
    const session = await createAdminSession(env.ADMIN_PASS);
    return redirect('welcome', adminCookie(session, request));
};
