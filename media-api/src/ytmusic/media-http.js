/**
 * The parts of the media transport that touch no file or stream, so a runtime without Node
 * (React Native) can use them. Reading a track's body and writing it to disk live in media.js.
 */
import { anySignal, timeoutError } from './http.js';
import { isAllowedMediaUrl } from './url.js';

const MEDIA_HEADERS = new Set(['accept', 'accept-language', 'range', 'user-agent']);
const MAX_REDIRECTS = 3;

/**
 * Both limits measure the server only. `headersMs` runs from sending a request until its
 * response headers arrive; `idleMs` runs while a body read is pending and no byte comes.
 * Neither counts the time a consumer takes between reads.
 */
export const MEDIA_TIMEOUTS = Object.freeze({ headersMs: 15_000, idleMs: 15_000 });

/** A media request the server refused or answered with the wrong range. `status` lets callers re-resolve on 403. */
export class MediaHttpError extends Error {
    constructor(message, status = null) {
        super(message);
        this.name = 'MediaHttpError';
        this.status = status;
    }
}

export function mediaRequestHeaders(headers, extra = {}) {
    const allowed = {};
    for (const [name, value] of Object.entries({ ...headers, ...extra })) {
        if (MEDIA_HEADERS.has(name.toLowerCase())) allowed[name] = value;
    }
    return allowed;
}

/**
 * Rejects with a TimeoutError when `pending` has not settled after `timeoutMs`. The timer exists
 * only while the operation is pending.
 */
export async function withDeadline(pending, timeoutMs, message) {
    let timer;
    const deadline = new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(timeoutError(message)), timeoutMs);
    });
    try {
        return await Promise.race([pending, deadline]);
    } finally {
        clearTimeout(timer);
    }
}

/**
 * googlevideo.com answers with a 302 to a closer redirector host, so redirects are followed by
 * hand and only to other signed googlevideo.com media URLs. Returns the final URL too, so later
 * chunks skip the redirect, and `abort` to drop the connection of a body that is not read to its end.
 */
export async function fetchMedia(fetchImpl, url, init, signal) {
    let current = url;
    for (let redirects = 0; ; redirects++) {
        const controller = new AbortController();
        const request = fetchImpl(current, {
            ...init,
            redirect: 'manual',
            signal: signal ? anySignal([signal, controller.signal]) : controller.signal,
        });
        let response;
        try {
            response = await withDeadline(request, MEDIA_TIMEOUTS.headersMs, 'Media server did not answer in time');
        } catch (error) {
            controller.abort();
            throw error;
        }
        if (response.status < 300 || response.status >= 400) return { response, url: current, abort: () => controller.abort() };
        const location = response.headers.get('location');
        await response.body?.cancel();
        if (!location || redirects >= MAX_REDIRECTS) {
            throw new MediaHttpError(`Media request redirected without a usable target (HTTP ${response.status})`, response.status);
        }
        const next = new URL(location, current).toString();
        if (!isAllowedMediaUrl(next)) throw new MediaHttpError('Refusing redirect to a non-googlevideo URL');
        current = next;
    }
}

/** Content length from a bounded HEAD request, or null when the server does not say. */
export async function contentLengthOf(fetchImpl, url, headers, signal) {
    if (!isAllowedMediaUrl(url)) return null;
    try {
        const { response } = await fetchMedia(fetchImpl, url, { method: 'HEAD', headers: mediaRequestHeaders(headers) }, signal);
        const length = Number(response.headers.get('content-length'));
        return response.ok && Number.isSafeInteger(length) && length > 0 ? length : null;
    } catch (error) {
        if (signal?.aborted) throw error;
        return null;
    }
}
