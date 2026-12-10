import { USER_AGENT_WEB } from './clients.js';
import { fetchText } from './http.js';
import { acceptLanguageHeader } from './locale.js';
import { assertVideoId } from './url.js';

const PAGE_MAX_BYTES = 4 * 1024 * 1024;
const PLAYER_JS_MAX_BYTES = 8 * 1024 * 1024;
const PLAYER_PATH = /^\/s\/player\/[A-Za-z0-9_-]+\/.+\.js$/;
const PLAYER_URL_PATTERNS = [/"PLAYER_JS_URL":"([^"]+)"/, /"jsUrl":"([^"]+)"/];
const LOOSE_PLAYER_URL = /(?<![A-Za-z0-9:/])(\/s\/player\/[A-Za-z0-9_-]+\/[^"'\\]*\.js[^"'\\]*)/;
const SIGNATURE_TIMESTAMP_IN_PAGE = /"(?:signatureTimestamp|sts|STS)"\s*:\s*(\d{5})(?![\w.])/;
const SIGNATURE_TIMESTAMP_IN_PLAYER = /(?:signatureTimestamp|sts)\s*:\s*(\d{5})(?![\w.])/;
const VISITOR_DATA = /"(?:VISITOR_DATA|visitorData)"\s*:\s*"([^"]+)"/;
const CLIENT_VERSION = /"INNERTUBE_CLIENT_VERSION"\s*:\s*"([^"]+)"/;

/** Only the player script path on youtube.com is trusted as a code location. */
export function validatePlayerUrl(value) {
    let url;
    try {
        url = new URL(value, 'https://www.youtube.com');
    } catch {
        return null;
    }
    const trustedHost = url.hostname === 'youtube.com' || url.hostname.endsWith('.youtube.com');
    if (url.protocol !== 'https:' || !trustedHost || url.port !== '' || url.username !== '') return null;
    return PLAYER_PATH.test(url.pathname) ? url.toString() : null;
}

export function extractPlayerUrl(html) {
    for (const pattern of PLAYER_URL_PATTERNS) {
        const raw = pattern.exec(html)?.[1];
        const url = raw && validatePlayerUrl(JSON.parse(`"${raw}"`));
        if (url) return url;
    }
    const loose = LOOSE_PLAYER_URL.exec(html)?.[1];
    return loose ? validatePlayerUrl(loose) : null;
}

export function parseWatchPage(html) {
    return {
        playerUrl: extractPlayerUrl(html),
        signatureTimestamp: Number(SIGNATURE_TIMESTAMP_IN_PAGE.exec(html)?.[1]) || null,
        visitorData: VISITOR_DATA.exec(html)?.[1] ?? null,
        clientVersion: CLIENT_VERSION.exec(html)?.[1] ?? null,
    };
}

export function parseSignatureTimestampFromPlayer(source) {
    return Number(SIGNATURE_TIMESTAMP_IN_PLAYER.exec(source)?.[1]) || null;
}

/**
 * Reads the watch page for the player script URL and signature timestamp (the
 * `sts` value web-style clients echo back in `playbackContext`).
 */
export async function fetchPlayerConfig({ fetch: fetchImpl, locale, videoId, signal }) {
    assertVideoId(videoId);
    const html = await fetchText(
        fetchImpl,
        'watch config',
        `https://www.youtube.com/watch?v=${videoId}&bpctr=9999999999&has_verified=1`,
        {
            headers: {
                'User-Agent': USER_AGENT_WEB,
                Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language': acceptLanguageHeader(locale),
            },
            maxBytes: PAGE_MAX_BYTES,
            signal,
        },
    );
    const config = parseWatchPage(html);
    if (!config.playerUrl) throw new Error('Unable to parse YouTube player JavaScript URL');
    if (config.signatureTimestamp === null) {
        const source = await fetchText(fetchImpl, 'player script', config.playerUrl, {
            headers: { 'User-Agent': USER_AGENT_WEB },
            maxBytes: PLAYER_JS_MAX_BYTES,
            timeoutMs: 8_000,
            signal,
        });
        config.signatureTimestamp = parseSignatureTimestampFromPlayer(source);
    }
    return config;
}
