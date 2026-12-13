const SESSION_COOKIE = 'buh_admin';
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

function toBase64Url(bytes: Uint8Array) {
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function timingSafeEqual(left: Uint8Array, right: Uint8Array) {
    if (left.length !== right.length) return false;
    let difference = 0;
    for (let index = 0; index < left.length; index += 1) {
        difference |= left[index] ^ right[index];
    }
    return difference === 0;
}

async function sessionSignature(expiry: string, password: string) {
    const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(password),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
    );
    const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(expiry));
    return toBase64Url(new Uint8Array(signature));
}

export function getAdminCookie(request: Request) {
    const cookies = request.headers.get('Cookie')?.split(';') ?? [];
    const cookie = cookies.find((value) => value.trim().startsWith(`${SESSION_COOKIE}=`));
    return cookie?.trim().slice(SESSION_COOKIE.length + 1) ?? '';
}

export async function createAdminSession(password: string) {
    const expiry = String(Math.floor(Date.now() / 1000) + SESSION_MAX_AGE);
    return `${expiry}.${await sessionSignature(expiry, password)}`;
}

export async function isAdminSessionValid(request: Request, password: string) {
    const [expiry, signature, extra] = getAdminCookie(request).split('.');
    const expiresAt = Number(expiry);
    if (
        extra !== undefined ||
        !/^\d+$/.test(expiry ?? '') ||
        !signature ||
        !Number.isSafeInteger(expiresAt) ||
        expiresAt <= Math.floor(Date.now() / 1000) ||
        expiresAt > Math.floor(Date.now() / 1000) + SESSION_MAX_AGE
    ) {
        return false;
    }

    const expected = await sessionSignature(expiry, password);
    return timingSafeEqual(new TextEncoder().encode(signature), new TextEncoder().encode(expected));
}

export function adminCookie(value: string, request: Request) {
    const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
    return `${SESSION_COOKIE}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MAX_AGE}${secure}`;
}

export function clearAdminCookie(request: Request) {
    const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
    return `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`;
}
