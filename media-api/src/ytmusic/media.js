import { createWriteStream } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { MEDIA_TIMEOUTS, MediaHttpError, contentLengthOf, fetchMedia, mediaRequestHeaders, withDeadline } from './media-http.js';
import { isAllowedMediaUrl } from './url.js';

export { MEDIA_TIMEOUTS, MediaHttpError, contentLengthOf };

// Consecutive failed requests that delivered no byte before a transfer is given up.
const MAX_STALLED_ATTEMPTS = 2;

/** The body of one Range response. Reads are bounded by the idle timeout; pauses between reads are not. */
class RangeBody {
    #reader;
    #abort;
    #expectedBytes;
    #received = 0;
    #finished = false;

    constructor(response, abort, expectedBytes) {
        this.#reader = response.body?.getReader() ?? null;
        this.#abort = abort;
        this.#expectedBytes = expectedBytes;
    }

    /** The next piece of the body, or null once the range is complete. */
    async read() {
        const { done, value } = this.#reader
            ? await withDeadline(this.#reader.read(), MEDIA_TIMEOUTS.idleMs, 'Media server stopped sending data')
            : { done: true };
        if (done) {
            this.#finished = true;
            if (this.#expectedBytes !== null && this.#received !== this.#expectedBytes) {
                throw new MediaHttpError(`Incomplete range: expected ${this.#expectedBytes} bytes, received ${this.#received}`);
            }
            return null;
        }
        this.#received += value.byteLength;
        if (this.#expectedBytes !== null && this.#received > this.#expectedBytes) {
            throw new MediaHttpError('Server sent more bytes than requested');
        }
        return Buffer.from(value);
    }

    /** Drops the connection unless the body was read to its end. */
    close() {
        if (this.#finished) return;
        this.#finished = true;
        this.#abort();
        this.#reader?.cancel().catch(() => {});
    }
}

/** The first byte a 206 response says it carries, or null when it does not say. */
function contentRangeStart(response) {
    const match = /^bytes (\d+)-/.exec(response.headers.get('content-range') ?? '');
    return match ? Number(match[1]) : null;
}

/** Requests the bytes from `offset` to `end` (to the end of the file when `end` is null) and checks the answer. */
async function openRange(fetchImpl, stream, url, offset, end, signal) {
    const range = `bytes=${offset}-${end ?? ''}`;
    const result = await fetchMedia(fetchImpl, url, { headers: mediaRequestHeaders(stream.headers, { Range: range }) }, signal);
    const { response } = result;
    const whole = response.status === 200 && offset === 0;
    if (response.status !== 206 && !whole) {
        await response.body?.cancel();
        throw new MediaHttpError(`Media request failed with HTTP ${response.status}`, response.status);
    }
    const start = whole ? 0 : contentRangeStart(response);
    if (start !== null && start !== offset) {
        await response.body?.cancel();
        throw new MediaHttpError(`Server answered with bytes from ${start} instead of ${offset}`, response.status);
    }
    const expectedBytes = end === null || whole ? (stream.contentLength === null ? null : stream.contentLength - offset) : end - offset + 1;
    return { body: new RangeBody(response, result.abort, expectedBytes), url: result.url, whole: whole || end === null };
}

/**
 * Streams the audio as consecutive bounded Range requests, the way the Android player does.
 * Yields Buffers starting at byte `start`. Throws MediaHttpError (with `status`) on rejection.
 *
 * A request or body read that fails for a network reason (dropped connection, silent server)
 * is retried from the exact byte reached; the error surfaces after two attempts in a row that
 * delivered nothing. The consumer may pause between reads for as long as it likes.
 */
export async function* streamAudio(stream, { fetch: fetchImpl = globalThis.fetch, start = 0, signal } = {}) {
    if (!isAllowedMediaUrl(stream.url)) throw new MediaHttpError('Refusing to request a non-googlevideo URL');
    const total = stream.contentLength;
    let url = stream.url;
    let offset = start;
    let stalledAttempts = 0;
    let range = null;

    /** The next chunk of the track, or null at its end. Network failures are absorbed here, away from `yield`. */
    async function nextChunk() {
        for (;;) {
            try {
                if (range === null) {
                    if (total !== null && offset >= total) return null;
                    const end = total === null ? null : Math.min(offset + stream.rangeChunkSizeBytes, total) - 1;
                    range = await openRange(fetchImpl, stream, url, offset, end, signal);
                    url = range.url;
                }
                const chunk = await range.body.read();
                if (chunk !== null) {
                    offset += chunk.byteLength;
                    stalledAttempts = 0;
                    return chunk;
                }
                const { whole } = range;
                range = null;
                if (whole) return null;
            } catch (error) {
                range?.body.close();
                range = null;
                if (error instanceof MediaHttpError || signal?.aborted) throw error;
                stalledAttempts += 1;
                if (stalledAttempts >= MAX_STALLED_ATTEMPTS) throw error;
            }
        }
    }

    try {
        for (let chunk = await nextChunk(); chunk !== null; chunk = await nextChunk()) yield chunk;
    } finally {
        range?.body.close();
    }
}

/**
 * Downloads the whole track to `path`. Bytes go to `<path>.part` and are renamed only
 * after the transfer completed, so an interrupted run never leaves a truncated file.
 */
export async function downloadAudio(stream, path, { fetch: fetchImpl, signal, onProgress } = {}) {
    const partial = `${path}.part`;
    let written = 0;
    async function* counted() {
        for await (const chunk of streamAudio(stream, { fetch: fetchImpl, signal })) {
            written += chunk.byteLength;
            onProgress?.(written, stream.contentLength);
            yield chunk;
        }
    }
    try {
        await pipeline(Readable.from(counted()), createWriteStream(partial));
        if (stream.contentLength !== null && written !== stream.contentLength) {
            throw new MediaHttpError(`Incomplete download: ${written} of ${stream.contentLength} bytes`);
        }
        await rename(partial, path);
    } catch (error) {
        await rm(partial, { force: true });
        throw error;
    }
    return written;
}
