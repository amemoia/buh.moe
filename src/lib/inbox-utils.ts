export const customSmileys = [
    { name: 'ae', src: '/emotes/ae.webp' },
    { name: 'aga', src: '/emotes/aga.webp' },
    { name: 'alright', src: '/emotes/alright.webp' },
    { name: 'babythink', src: '/emotes/babythink.webp' },
    { name: 'baseg', src: '/emotes/baseg.webp' },
    { name: 'blyat', src: '/emotes/blyat.webp' },
    { name: 'catpls', src: '/emotes/catpls.webp' },
    { name: 'clappi', src: '/emotes/clappi.webp' },
    { name: 'dansi', src: '/emotes/dansi.webp' },
    { name: 'evil', src: '/emotes/evil.webp' },
    { name: 'eww', src: '/emotes/eww.webp' },
    { name: 'genius', src: '/emotes/genius.webp' },
    { name: 'gulp', src: '/emotes/gulp.webp' },
    { name: 'hehe', src: '/emotes/hehe.webp' },
    { name: 'kannasip', src: '/emotes/kannasip.webp' },
    { name: 'lizun', src: '/emotes/lizun.webp' },
    { name: 'lol', src: '/emotes/lol.webp' },
    { name: 'looking', src: '/emotes/looking.webp' },
    { name: 'monka', src: '/emotes/monka.webp' },
    { name: 'moouhh', src: '/emotes/moouhh.webp' },
    { name: 'muga', src: '/emotes/muga.webp' },
    { name: 'naruhodo', src: '/emotes/naruhodo.webp' },
    { name: 'nerd', src: '/emotes/nerd.webp' },
    { name: 'nom', src: '/emotes/nom.webp' },
    { name: 'nope', src: '/emotes/nope.webp' },
    { name: 'okak', src: '/emotes/okak.webp' },
    { name: 'oopsie', src: '/emotes/oopsie.webp' },
    { name: 'plink', src: '/emotes/plink.webp' },
    { name: 'pregarf', src: '/emotes/pregarf.webp' },
    { name: 'qq', src: '/emotes/qq.webp' },
    { name: 'really', src: '/emotes/really.webp' },
    { name: 'saj', src: '/emotes/saj.webp' },
    { name: 'schizo', src: '/emotes/schizo.webp' },
    { name: 'smirky', src: '/emotes/smirky.webp' },
    { name: 'sniffa', src: '/emotes/sniffa.webp' },
    { name: 'steambored', src: '/emotes/steambored.webp' },
    { name: 'steamfacepalm', src: '/emotes/steamfacepalm.webp' },
    { name: 'steamhappy', src: '/emotes/steamhappy.webp' },
    { name: 'steammocking', src: '/emotes/steammocking.webp' },
    { name: 'steamsad', src: '/emotes/steamsad.webp' },
    { name: 'sus', src: '/emotes/sus.webp' },
    { name: 'tuff', src: '/emotes/tuff.webp' },
    { name: 'uuh', src: '/emotes/uuh.webp' },
    { name: 'waaaaave', src: '/emotes/waaaaave.webp' },
    { name: 'wisdom', src: '/emotes/wisdom.webp' },
    { name: 'yes', src: '/emotes/yes.webp' },
] as const;

const customSmileySources = new Map<string, string>(
    customSmileys.map(({ name, src }) => [name, src] as const),
);

const unicodeSmileys = new Map([
    ['cry', '😭'],
    ['heart', '💖'],
    ['laugh', '😆'],
    ['sad', '😢'],
    ['shrug', '🤷'],
    ['smile', '🙂'],
    ['wave', '👋'],
]);

const ubbTags: Record<string, { open: string; close: string }> = {
    b: { open: '<strong>', close: '</strong>' },
    i: { open: '<em>', close: '</em>' },
    u: { open: '<u>', close: '</u>' },
    s: { open: '<s>', close: '</s>' },
    quote: { open: '<span class="ubb-quote">', close: '</span>' },
    code: { open: '<code class="ubb-code">', close: '</code>' },
};

const escapeHtml = (value: string) => value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const renderText = (value: string, inCode: boolean) => {
    const escaped = escapeHtml(value);
    if (inCode) return escaped;
    return escaped.replace(/:([a-z][a-z0-9_-]*):/gi, (match, name: string) => {
        const normalizedName = name.toLowerCase();
        const src = customSmileySources.get(normalizedName);
        if (src) {
            return `<img class="ubb-smiley" src="${escapeHtml(src)}" alt=":${normalizedName}:" title=":${normalizedName}:" loading="lazy" decoding="async">`;
        }
        return unicodeSmileys.get(normalizedName) ?? match;
    });
};

const safeUrl = (value: string) => {
    try {
        const url = new URL(value, 'https://buh.moe');
        return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null;
    } catch {
        return null;
    }
};

export function renderUbb(value: string) {
    const tokens = /\[(\/?)(b|i|u|s|quote|code|url)(?:=([^\]\r\n]{1,2048}))?\]/gi;
    const stack: { name: string; close: string }[] = [];
    const output: string[] = [];
    let cursor = 0;

    for (const match of value.matchAll(tokens)) {
        const index = match.index ?? 0;
        const token = match[0];
        const name = match[2].toLowerCase();
        const closing = Boolean(match[1]);
        const argument = match[3];
        const insideCode = stack.some((tag) => tag.name === 'code');

        output.push(renderText(value.slice(cursor, index), insideCode));
        cursor = index + token.length;

        if (insideCode && !(closing && name === 'code')) {
            output.push(escapeHtml(token));
            continue;
        }

        if (closing) {
            const current = stack.at(-1);
            if (current?.name === name) {
                output.push(current.close);
                stack.pop();
            } else {
                output.push(escapeHtml(token));
            }
            continue;
        }

        if (name === 'url') {
            const href = argument ? safeUrl(argument.trim()) : null;
            if (!href) {
                output.push(escapeHtml(token));
                continue;
            }
            output.push(`<a class="ubb-link" href="${escapeHtml(href)}" rel="nofollow noopener noreferrer">`);
            stack.push({ name, close: '</a>' });
            continue;
        }

        const tag = ubbTags[name];
        if (!tag || argument) {
            output.push(escapeHtml(token));
            continue;
        }
        output.push(tag.open);
        stack.push({ name, close: tag.close });
    }

    output.push(renderText(value.slice(cursor), stack.some((tag) => tag.name === 'code')));
    while (stack.length) output.push(stack.pop()!.close);
    return output.join('');
}

export function ubbToText(value: string) {
    const withLinkTargets = value.replace(
        /\[url=([^\]\r\n]{1,2048})\]([\s\S]*?)\[\/url\]/gi,
        (_match, rawUrl: string, label: string) => {
            const href = safeUrl(rawUrl.trim());
            return href ? `${label} (${href})` : label;
        },
    );
    return withLinkTargets
        .replace(/\[(\/?)(b|i|u|s|quote|code|url)(?:=[^\]\r\n]{1,2048})?\]/gi, '')
        .replace(/:([a-z][a-z0-9_-]*):/gi, (match, name: string) => {
            const normalizedName = name.toLowerCase();
            return unicodeSmileys.get(normalizedName) ?? (customSmileySources.has(normalizedName) ? `:${normalizedName}:` : match);
        })
        .replace(/\s+/g, ' ')
        .trim();
}

export function matchesWordFilter(value: string, term: string) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^\\p{L}\\p{N}_])${escaped}($|[^\\p{L}\\p{N}_])`, 'iu').test(value);
}

export function countryFlag(countryCode: string | null) {
    if (!countryCode || !/^[A-Z]{2}$/.test(countryCode)) return null;
    return String.fromCodePoint(...Array.from(countryCode, (letter) => 127397 + letter.charCodeAt(0)));
}

export function normalizeCountryCode(value: unknown) {
    if (typeof value !== 'string') return null;
    const countryCode = value.toUpperCase();
    return /^[A-Z]{2}$/.test(countryCode) && countryCode !== 'XX' ? countryCode : null;
}

export async function hashIpAddress(ip: string, secret: string) {
    const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
    );
    const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(ip));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function getIpBlockSecret(secret: string | undefined, isDevelopment: boolean) {
    return secret || (isDevelopment ? 'buh.moe-local-ip-block-secret-v1' : null);
}
