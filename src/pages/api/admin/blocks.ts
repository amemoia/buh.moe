import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { isAdminSessionValid } from '../../../lib/admin-session';
import { getIpBlockSecret } from '../../../lib/inbox-utils';

export const prerender = false;

const redirect = (status: string, form: FormData) => {
    const inboxRedirect = form.get('return') === 'inbox';
    const params = new URLSearchParams({ status });
    if (inboxRedirect) {
        const filter = form.get('filter');
        const search = form.get('q');
        if (typeof filter === 'string' && ['all', 'pending', 'published', 'hidden'].includes(filter)) {
            params.set('filter', filter);
        }
        if (typeof search === 'string' && search.trim()) {
            params.set('q', search.trim().slice(0, 100));
        }
    }
    const destination = inboxRedirect ? '/ask/admin' : '/ask/admin/settings';
    return new Response(null, {
        status: 303,
        headers: { Location: `${destination}?${params.toString()}` },
    });
};

export const POST: APIRoute = async ({ request }) => {
    if (request.headers.get('Origin') !== new URL(request.url).origin) {
        return new Response('Forbidden', { status: 403 });
    }
    if (!env.ADMIN_PASS || !(await isAdminSessionValid(request, env.ADMIN_PASS))) {
        return new Response('Unauthorized', { status: 401 });
    }
    if (!getIpBlockSecret(env.IP_BLOCK_SECRET, import.meta.env.DEV)) {
        return new Response('IP blocking is not configured', { status: 503 });
    }

    const form = await request.formData();
    const id = Number(form.get('id'));
    const action = form.get('action');
    if (!Number.isSafeInteger(id) || id < 1 || !['block', 'unblock'].includes(String(action))) {
        return new Response('Invalid action', { status: 400 });
    }

    const row = action === 'unblock'
        ? await env.DB.prepare('SELECT ip_hash FROM Inbox WHERE id = ?')
            .bind(id).first<{ ip_hash: string | null }>()
        : await env.DB.prepare(
            "SELECT ip_hash FROM Inbox WHERE id = ? AND status != 'deleted'",
        ).bind(id).first<{ ip_hash: string | null }>();
    if (!row) return new Response('Entry not found', { status: 404 });
    if (!row.ip_hash) return new Response('IP information is unavailable for this entry', { status: 409 });

    if (action === 'block') {
        await env.DB.prepare(
            'INSERT INTO BlockedIPs (ip_hash, source_entry_id) VALUES (?, ?) ON CONFLICT(ip_hash) DO NOTHING',
        ).bind(row.ip_hash, id).run();
        return redirect('ip-blocked', form);
    }

    await env.DB.prepare('DELETE FROM BlockedIPs WHERE ip_hash = ?').bind(row.ip_hash).run();
    return redirect('ip-unblocked', form);
};
