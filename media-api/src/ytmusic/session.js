import { USER_AGENT_WEB } from './clients.js';
import { fetchText } from './http.js';
import { acceptLanguageHeader, systemLocale } from './locale.js';

const VISITOR_DATA_URL = 'https://www.youtube.com/sw.js_data';
const MUSIC_HOME_URL = 'https://music.youtube.com';
const MAX_VISITOR_RESPONSE_BYTES = 2 * 1024 * 1024;
const VISITOR_DATA_REGEX = /"(?:VISITOR_DATA|visitorData)"\s*:\s*"([^"]+)"/;

/**
 * The service worker bootstrap carries the anonymous visitor ID at a fixed
 * position of its JSON payload, after a one-line anti-XSSI prefix.
 */
export function parseServiceWorkerVisitorData(body) {
    try {
        const payload = JSON.parse(body.slice(body.indexOf('\n') + 1).trimStart());
        const value = payload[0][2][0][0][13];
        return typeof value === 'string' && value.trim() !== '' ? value : null;
    } catch {
        return null;
    }
}

export function parseHomepageVisitorData(html) {
    return VISITOR_DATA_REGEX.exec(html)?.[1] ?? null;
}

async function fetchVisitorData(fetchImpl, locale) {
    const language = acceptLanguageHeader(locale);
    try {
        const body = await fetchText(fetchImpl, 'visitorData', VISITOR_DATA_URL, {
            headers: { 'User-Agent': USER_AGENT_WEB, Accept: 'application/json,text/plain,*/*', 'Accept-Language': language },
            maxBytes: MAX_VISITOR_RESPONSE_BYTES,
            timeoutMs: 8_000,
        });
        const visitorData = parseServiceWorkerVisitorData(body);
        if (visitorData) return visitorData;
    } catch {
        // The music homepage below carries the same ID.
    }
    const html = await fetchText(fetchImpl, 'visitorData', MUSIC_HOME_URL, {
        headers: { 'User-Agent': USER_AGENT_WEB, Accept: 'text/html,*/*;q=0.8', 'Accept-Language': language },
        maxBytes: MAX_VISITOR_RESPONSE_BYTES,
    });
    return parseHomepageVisitorData(html);
}

/** Rejects as soon as `signal` aborts, without cancelling the shared work behind `promise`. */
function abortable(promise, signal) {
    if (!signal) return promise;
    return new Promise((resolve, reject) => {
        const onAbort = () => reject(signal.reason);
        signal.addEventListener('abort', onAbort, { once: true });
        promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
    });
}

/**
 * Anonymous session: the locale plus a lazily fetched, cached visitor ID. Share one instance
 * between StreamExtractor and MusicCatalog so both present the same visitor to YouTube.
 */
export class Session {
    #fetch;
    #visitorData = null;
    #pending = null;

    constructor({ fetch: fetchImpl = globalThis.fetch, locale = systemLocale(), visitorData = null } = {}) {
        this.#fetch = fetchImpl;
        this.locale = locale;
        this.#visitorData = visitorData;
    }

    get visitorData() {
        return this.#visitorData;
    }

    /**
     * Concurrent callers share one fetch. It is deliberately not tied to any caller's signal:
     * one aborted request must not fail the others waiting for the same visitor ID.
     */
    async ensureVisitorData(signal) {
        if (this.#visitorData) return this.#visitorData;
        signal?.throwIfAborted();
        this.#pending ??= fetchVisitorData(this.#fetch, this.locale)
            .then((visitorData) => {
                this.#visitorData = visitorData;
                return visitorData;
            })
            .finally(() => {
                this.#pending = null;
            });
        return abortable(this.#pending, signal);
    }

    /** Drops a visitor ID that YouTube stopped accepting so the next call fetches a fresh one. */
    invalidate() {
        this.#visitorData = null;
    }
}
