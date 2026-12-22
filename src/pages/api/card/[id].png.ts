import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { init, Renderer, type ImageSource } from '@takumi-rs/wasm';
import wasmModule from '@takumi-rs/wasm/auto';
import twemoji from '@discordapp/twemoji';
import { countryFlag, customSmileys, ubbToText } from '../../../lib/inbox-utils';

export const prerender = false;

type PublicAskCard = {
    id: number;
    name: string;
    message: string;
    reply: string | null;
    country_code: string | null;
    created_at: number;
};

const customSmileySources = new Map<string, string>(
    customSmileys.map(({ name, src }) => [name, src] as const),
);

let rendererPromise: Promise<Renderer> | null = null;
const assetCache = new Map<string, ArrayBuffer>();
const graphemeSegmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });

async function getRenderer(origin: string): Promise<Renderer> {
    if (!rendererPromise) {
        rendererPromise = (async () => {
            await init({ module_or_path: wasmModule });
            const renderer = new Renderer();

            await Promise.all([
                (async () => {
                    try {
                        const fontResponse = await env.ASSETS.fetch(new URL('/fonts/SF-Pro.woff2', origin));
                        if (fontResponse.ok) {
                            await renderer.registerFont({
                                name: 'SF Pro',
                                data: await fontResponse.arrayBuffer(),
                                generic: 'sans-serif',
                            });
                        }
                    } catch (error) {
                        console.error('Failed to load SF-Pro.woff2 for OG card:', error);
                    }
                })(),
                (async () => {
                    try {
                        const fontResponse = await env.ASSETS.fetch(new URL('/fonts/NewYork.woff2', origin));
                        if (fontResponse.ok) {
                            await renderer.registerFont({
                                name: 'New York',
                                data: await fontResponse.arrayBuffer(),
                                weight: 400,
                                style: 'normal',
                                generic: 'serif',
                            });
                        }
                    } catch (error) {
                        console.error('Failed to load NewYork.woff2 for OG card:', error);
                    }
                })(),
            ]);

            return renderer;
        })().catch((error) => {
            rendererPromise = null;
            throw error;
        });
    }
    return rendererPromise;
}

async function loadAssetBytes(paths: Iterable<string>, origin: string): Promise<ImageSource[]> {
    const uniquePaths = [...new Set(paths)];
    const results = await Promise.all(
        uniquePaths.map(async (path): Promise<ImageSource | null> => {
            const cached = assetCache.get(path);
            if (cached) return { src: path, data: cached };

            try {
                const response = await env.ASSETS.fetch(new URL(path, origin));
                if (!response.ok) return null;
                const data = await response.arrayBuffer();
                if (assetCache.size < 256) {
                    assetCache.set(path, data);
                }
                return { src: path, data };
            } catch {
                return null;
            }
        }),
    );

    return results.filter((item): item is ImageSource => item !== null);
}

const escapeHtml = (value: string) =>
    value
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');

const truncateText = (value: string, maxLength: number) => {
    const normalized = value.replace(/\s+/g, ' ').trim();
    const graphemes = Array.from(graphemeSegmenter.segment(normalized), ({ segment }) => segment);
    if (graphemes.length <= maxLength) return normalized;

    let sliced = graphemes.slice(0, maxLength - 1).join('').trimEnd();
    sliced = sliced.replace(/:[a-z][a-z0-9_-]*$/i, '').trimEnd();
    return `${sliced}…`;
};

const pickMessageFontSize = (length: number, hasReply: boolean) => {
    if (hasReply) {
        if (length <= 70) return 54;
        if (length <= 140) return 44;
        return 36;
    }
    if (length <= 60) return 68;
    if (length <= 130) return 56;
    if (length <= 220) return 46;
    return 38;
};

function renderRichText(value: string, assetPaths: Set<string>): string {
    const emotePattern = /:([a-z][a-z0-9_-]*):/gi;
    const output: string[] = [];
    let cursor = 0;

    const pushWithTwemoji = (text: string) => {
        if (!text) return;
        const escaped = escapeHtml(text);
        const parsed = twemoji.parse(escaped, {
            base: '/assets/twemoji/',
            folder: 'svg',
            ext: '.svg',
            callback: (icon) => {
                const src = `/assets/twemoji/svg/${icon}.svg`;
                assetPaths.add(src);
                return src;
            },
            attributes: () => ({
                style: 'display: inline-block; width: 1em; height: 1em; margin: 0 0.08em; vertical-align: -0.15em;',
            }),
        });
        output.push(parsed);
    };

    for (const match of value.matchAll(emotePattern)) {
        const index = match.index ?? 0;
        const token = match[0];
        const name = match[1].toLowerCase();
        const src = customSmileySources.get(name);

        if (!src) continue;

        pushWithTwemoji(value.slice(cursor, index));
        assetPaths.add(src);
        output.push(
            `<img src="${escapeHtml(src)}" alt="${escapeHtml(token)}" style="display: inline-block; width: 1.25em; height: 1.25em; object-fit: contain; margin: 0 0.08em; vertical-align: -0.22em;" />`,
        );
        cursor = index + token.length;
    }

    pushWithTwemoji(value.slice(cursor));
    return output.join('');
}

function buildCardHtml(entry: PublicAskCard): { html: string; assetPaths: Set<string> } {
    const assetPaths = new Set<string>();
    const flag = countryFlag(entry.country_code);
    const senderRaw = truncateText(entry.name || 'Anonymous', 28);
    const senderHtml = renderRichText(flag ? `${senderRaw} ${flag}` : senderRaw, assetPaths);

    const hasReply = Boolean(entry.reply && entry.reply.trim());
    const rawMessage = ubbToText(entry.message);
    const messageHtml = renderRichText(truncateText(rawMessage, hasReply ? 170 : 260), assetPaths);
    const replyHtml = hasReply
        ? renderRichText(truncateText(ubbToText(entry.reply!), 115), assetPaths)
        : '';
    const fontSize = pickMessageFontSize(rawMessage.length, hasReply);

    const dateLabel = new Date(entry.created_at * 1000).toLocaleDateString('en-GB', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });

    const html = `
        <div style="
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            width: 1200px;
            height: 630px;
            background-color: #000000;
            background-image: radial-gradient(ellipse 80% 65% at 50% 0%, rgba(190, 25, 49, 0.34), transparent);
            color: #ffffff;
            font-family: 'SF Pro', sans-serif;
            padding: 42px 56px;
            border-top: 5px solid #BE1931;
            box-sizing: border-box;
        ">
            <div style="
                display: flex;
                flex-direction: row;
                align-items: center;
                justify-content: space-between;
                width: 100%;
            ">
                <div style="
                    display: flex;
                    flex-direction: row;
                    align-items: baseline;
                    gap: 10px;
                    font-size: 34px;
                    font-weight: 700;
                ">
                    <span style="color: #ffffff;">buh.moe</span>
                    <span style="color: rgba(255, 255, 255, 0.35);">/</span>
                    <span style="color: #e94f66; font-family: 'New York', serif; font-weight: 400;">ask</span>
                </div>
                <div style="
                    display: flex;
                    flex-direction: row;
                    align-items: baseline;
                    gap: 14px;
                    font-size: 28px;
                ">
                    <span style="color: #e94f66; font-family: 'New York', serif;">${senderHtml}</span>
                    <span style="color: rgba(255, 255, 255, 0.4);">·</span>
                    <span style="color: rgba(255, 255, 255, 0.65);">${escapeHtml(dateLabel)}</span>
                </div>
            </div>

            <div style="
                display: flex;
                flex-direction: column;
                justify-content: center;
                flex: 1;
                min-height: 0;
                overflow: hidden;
                gap: 22px;
                padding: 18px 0;
            ">
                <div style="
                    display: flex;
                    flex-direction: column;
                    border-left: 5px solid #e94f66;
                    padding-left: 28px;
                    min-width: 0;
                ">
                    <div style="
                        font-family: 'SF Pro', sans-serif;
                        font-size: ${fontSize}px;
                        font-weight: 500;
                        line-height: 1.24;
                        color: #ffffff;
                        overflow-wrap: break-word;
                        word-break: break-word;
                        overflow: hidden;
                        line-clamp: ${hasReply ? 3 : 6};
                    ">${messageHtml}</div>
                </div>

                ${
                    hasReply
                        ? `<div style="
                            display: flex;
                            flex-direction: column;
                            gap: 6px;
                            padding-left: 33px;
                            min-width: 0;
                        ">
                            <div style="
                                font-family: 'New York', serif;
                                font-size: 26px;
                                color: #e94f66;
                            ">my reply</div>
                            <div style="
                                font-size: 32px;
                                line-height: 1.3;
                                color: rgba(255, 255, 255, 0.85);
                                overflow-wrap: break-word;
                                word-break: break-word;
                                overflow: hidden;
                                line-clamp: 2;
                            ">${replyHtml}</div>
                        </div>`
                        : ''
                }
            </div>

            <div style="
                display: flex;
                flex-direction: row;
                align-items: center;
                justify-content: space-between;
                width: 100%;
                padding-top: 18px;
                border-top: 1px solid rgba(233, 79, 102, 0.35);
                font-size: 26px;
            ">
                <span style="color: rgba(255, 255, 255, 0.55);">buh.moe/ask/q/${entry.id}</span>
                <div style="display: flex; flex-direction: row; align-items: center; gap: 8px; color: #e94f66; font-family: 'New York', serif;">
                    <span>send a message</span>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#e94f66" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M7 7h10v10" />
                        <path d="M7 17 17 7" />
                    </svg>
                </div>
            </div>
        </div>
    `;

    return { html, assetPaths };
}

export const GET: APIRoute = async ({ params, request }) => {
    const requestedId = params.id ?? '';
    const parsedId = /^[1-9]\d*$/.test(requestedId) ? Number(requestedId) : 0;
    if (!Number.isSafeInteger(parsedId) || parsedId <= 0) {
        return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
    }

    const entry = await env.DB.prepare(`
        SELECT id, name, message, reply, country_code, created_at
        FROM Inbox
        WHERE id = ? AND status = 'published'
    `).bind(parsedId).first<PublicAskCard>();

    if (!entry) {
        return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
    }

    const origin = new URL(request.url).origin;
    const { html, assetPaths } = buildCardHtml(entry);
    const [renderer, images] = await Promise.all([
        getRenderer(origin),
        loadAssetBytes(assetPaths, origin),
    ]);

    const png = await renderer.render(html, {
        width: 1200,
        height: 630,
        format: 'png',
        images,
    });

    return new Response(png, {
        status: 200,
        headers: {
            'Content-Type': 'image/png',
            'Cache-Control': 'public, max-age=300, s-maxage=3600',
        },
    });
};
