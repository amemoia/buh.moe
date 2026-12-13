import type { APIRoute } from 'astro';
import { clearAdminCookie } from '../../../lib/admin-session';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
    if (request.headers.get('Origin') !== new URL(request.url).origin) {
        return new Response('Forbidden', { status: 403 });
    }
    return new Response(null, {
        status: 303,
        headers: {
            Location: '/ask/admin',
            'Set-Cookie': clearAdminCookie(request),
        },
    });
};
