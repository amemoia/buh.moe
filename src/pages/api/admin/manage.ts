import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { isAdminSessionValid } from '../../../lib/admin-session';

export const prerender = false;

const redirect = (status: string, form: FormData, savedId?: number) => {
    const params = new URLSearchParams({ status });
    const filter = form.get('filter');
    const search = form.get('q');
    if (typeof filter === 'string' && ['all', 'pending', 'published', 'hidden'].includes(filter)) {
        params.set('filter', filter);
    }
    if (typeof search === 'string' && search.trim()) {
        params.set('q', search.trim().slice(0, 100));
    }
    if (savedId !== undefined) params.set('saved', String(savedId));
    return new Response(null, {
        status: 303,
        headers: { Location: `/ask/admin?${params.toString()}` },
    });
};

export const POST: APIRoute = async ({ request }) => {
    if (request.headers.get('Origin') !== new URL(request.url).origin) {
        return new Response('Forbidden', { status: 403 });
    }
    if (!env.ADMIN_PASS || !(await isAdminSessionValid(request, env.ADMIN_PASS))) {
        return new Response('Unauthorized', { status: 401 });
    }

    const form = await request.formData();
    const id = Number(form.get('id'));
    const action = form.get('action');
    const replyValue = form.get('reply');
    if (
        !Number.isSafeInteger(id) ||
        id < 1 ||
        typeof action !== 'string' ||
        typeof replyValue !== 'string' ||
        replyValue.length > 2000
    ) {
        return new Response('Invalid entry', { status: 400 });
    }

    if (!['publish', 'save', 'hide', 'delete'].includes(action)) {
        return new Response('Invalid action', { status: 400 });
    }

    const row = await env.DB.prepare(
        'SELECT id, status FROM Inbox WHERE id = ? AND status != ?',
    ).bind(id, 'deleted').first<{ id: number; status: string }>();
    if (!row) return new Response('Entry not found', { status: 404 });

    if (action === 'publish') {
        await env.DB.prepare('UPDATE Inbox SET status = ?, published_at = unixepoch() WHERE id = ?')
            .bind('published', id)
            .run();
        return redirect('published', form);
    }
    if (action === 'save') {
        await env.DB.prepare('UPDATE Inbox SET reply = ? WHERE id = ?')
            .bind(replyValue.trim() || null, id)
            .run();
        return redirect('saved', form, id);
    }
    if (action === 'hide') {
        await env.DB.prepare('UPDATE Inbox SET status = ? WHERE id = ?')
            .bind('hidden', id)
            .run();
        return redirect('hidden', form);
    }
    if (action === 'delete') {
        await env.DB.prepare(
            'UPDATE Inbox SET name = ?, message = ?, reply = NULL, status = ? WHERE id = ?',
        ).bind('', '', 'deleted', id).run();
        return redirect('deleted', form);
    }

    return new Response('Invalid action', { status: 400 });
};
