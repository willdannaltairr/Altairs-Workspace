const CPN_ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_';
const N_PARAMETER = /[&?](?:n|%6[eE])=([^&#]+)/;
const SAFE_VIDEO_ID = /^[A-Za-z0-9_-]{1,64}$/;

export function assertVideoId(videoId) {
    if (typeof videoId !== 'string' || !SAFE_VIDEO_ID.test(videoId)) {
        throw new TypeError('Invalid video ID');
    }
    return videoId;
}

/** Accepts a bare video ID or a youtube.com / music.youtube.com / youtu.be URL. */
export function parseVideoId(input) {
    if (SAFE_VIDEO_ID.test(input)) return input;
    let url;
    try {
        url = new URL(input);
    } catch {
        throw new TypeError('Not a video ID or YouTube URL');
    }
    const host = url.hostname.replace(/^www\./, '');
    const id = host === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v');
    return assertVideoId(id ?? '');
}

/** Random bytes from Web Crypto where the runtime has it (Node, browsers), else Math.random. */
function randomBytes(length) {
    const bytes = new Uint8Array(length);
    if (typeof globalThis.crypto?.getRandomValues === 'function') {
        globalThis.crypto.getRandomValues(bytes);
    } else {
        for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    return bytes;
}

/** The nonce only tells playback sessions apart, so Math.random is good enough as a fallback. */
export function generateClientPlaybackNonce() {
    let nonce = '';
    // 256 is a multiple of the alphabet's 64 characters, so `% 64` keeps every character equally likely.
    for (const byte of randomBytes(16)) nonce += CPN_ALPHABET[byte % CPN_ALPHABET.length];
    return nonce;
}

/** Only signed googlevideo.com media URLs may receive tokens, nonces or cookies. */
export function isAllowedMediaUrl(value) {
    let url;
    try {
        url = new URL(value);
    } catch {
        return false;
    }
    return (
        url.protocol === 'https:' &&
        url.port === '' &&
        url.username === '' &&
        url.password === '' &&
        (url.hostname === 'googlevideo.com' || url.hostname.endsWith('.googlevideo.com')) &&
        url.pathname === '/videoplayback'
    );
}

export function hasNParameter(url) {
    return N_PARAMETER.test(url);
}

/**
 * Appends a raw query parameter before any fragment. URLSearchParams is avoided
 * on purpose: re-serialising would re-encode the signed parameters.
 */
export function appendQuery(url, parameter) {
    const hash = url.indexOf('#');
    const base = hash < 0 ? url : url.slice(0, hash);
    const fragment = hash < 0 ? '' : url.slice(hash);
    return `${base}${base.includes('?') ? '&' : '?'}${parameter}${fragment}`;
}

function hasQueryKey(url, key) {
    const query = url.split('#')[0].split('?')[1] ?? '';
    return query.split('&').some((pair) => pair.split('=')[0] === key);
}

export function withPoToken(url, poToken) {
    if (!poToken || hasQueryKey(url, 'pot')) return url;
    return appendQuery(url, `pot=${encodeURIComponent(poToken)}`);
}

export function withClientPlaybackNonce(url, nonce) {
    if (!isAllowedMediaUrl(url) || hasQueryKey(url, 'cpn')) return url;
    return appendQuery(url, `cpn=${nonce}`);
}

/** Expiry in epoch milliseconds, from the signed `expire` parameter or the response lifetime. */
export function streamExpiry(url, expiresInSeconds, now = Date.now()) {
    const match = /[?&]expire=(\d+)/.exec(url);
    if (match) return Number(match[1]) * 1000;
    return expiresInSeconds > 0 ? now + expiresInSeconds * 1000 : null;
}
