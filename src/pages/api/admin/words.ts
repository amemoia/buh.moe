import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { isAdminSessionValid } from '../../../lib/admin-session';

export const prerender = false;

const redirect = (status: string) => new Response(null, {
    status: 303,
    headers: { Location: `/ask/admin/settings?status=${status}` },
});

export const POST: APIRoute = async ({ request }) => {
    if (request.headers.get('Origin') !== new URL(request.url).origin) {
        return new Response('Forbidden', { status: 403 });
    }
    if (!env.ADMIN_PASS || !(await isAdminSessionValid(request, env.ADMIN_PASS))) {
        return new Response('Unauthorized', { status: 401 });
    }

    const form = await request.formData();
    const action = form.get('action');
    if (action === 'add') {
        const value = form.get('term');
        if (typeof value !== 'string') return new Response('Invalid word filter', { status: 400 });
        const term = value.trim();
        if (!term || term.length > 80 || /[\u0000-\u001f\u007f]/.test(term)) {
            return redirect('word-invalid');
        }
        const existing = await env.DB.prepare(
            'SELECT 1 AS found FROM WordFilters WHERE term = ? COLLATE NOCASE',
        ).bind(term).first();
        if (!existing) {
            const count = await env.DB.prepare(
                'SELECT COUNT(*) AS count FROM WordFilters',
            ).first<{ count: number }>();
            if ((count?.count ?? 0) >= 100) return redirect('word-limit');
        }
        await env.DB.prepare(
            'INSERT INTO WordFilters (term) VALUES (?) ON CONFLICT(term) DO NOTHING',
        ).bind(term).run();
        return redirect('word-added');
    }

    if (action === 'remove') {
        const id = Number(form.get('id'));
        if (!Number.isSafeInteger(id) || id < 1) return new Response('Invalid word filter', { status: 400 });
        await env.DB.prepare('DELETE FROM WordFilters WHERE id = ?').bind(id).run();
        return redirect('word-removed');
    }

    return new Response('Invalid action', { status: 400 });
};
