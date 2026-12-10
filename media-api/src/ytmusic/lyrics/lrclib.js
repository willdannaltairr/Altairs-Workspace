import { CatalogError, httpError, retryAfterSeconds } from '../catalog/errors.js';
import { combineSignals, readTextBounded } from '../http.js';
import { parseLrc } from './lrc.js';

const LRCLIB_ORIGIN = 'https://lrclib.net';
// Deliberately generic: it names neither this library nor the application using it.
const DEFAULT_USER_AGENT = 'lyrics-client/1.0';
const SOURCE = 'LRCLIB';
const REQUEST_TIMEOUT_MS = 10_000;
const RESPONSE_MAX_BYTES = 4 * 1024 * 1024;
const DURATION_TOLERANCE_SECONDS = 3;
const BUSY_STATUSES = new Set([429, 503]);
const NONE = Object.freeze({ kind: 'none' });

const clean = (value) => (typeof value === 'string' ? value.trim() : '');

/** GETs one LRCLIB endpoint. Resolves with the decoded JSON, or null when the service has no match (404). */
async function getJson({ fetchImpl, userAgent, signal }, path, params) {
    const url = new URL(path, LRCLIB_ORIGIN);
    for (const [name, value] of Object.entries(params)) {
        if (value !== null && value !== '') url.searchParams.set(name, String(value));
    }
    let text;
    try {
        const response = await fetchImpl(url.toString(), {
            headers: { Accept: 'application/json', 'User-Agent': userAgent },
            signal: combineSignals(signal, REQUEST_TIMEOUT_MS),
        });
        if (!response.ok) {
            await response.body?.cancel();
            if (response.status === 404) return null;
            if (BUSY_STATUSES.has(response.status)) {
                throw new CatalogError('RATE_LIMITED', `LRCLIB asked to slow down (HTTP ${response.status})`, {
                    status: response.status,
                    retryAfterSeconds: retryAfterSeconds(response.headers),
                });
            }
            throw httpError('LRCLIB', response);
        }
        text = await readTextBounded(response, RESPONSE_MAX_BYTES);
    } catch (error) {
        if (error instanceof CatalogError || signal?.aborted) throw error;
        throw new CatalogError('NETWORK', `Request to LRCLIB failed: ${error.message}`, { cause: error });
    }
    try {
        return JSON.parse(text);
    } catch (cause) {
        throw new CatalogError('PARSE', 'LRCLIB response is not JSON', { cause });
    }
}

const isInstrumental = (record) => record !== null && typeof record === 'object' && record.instrumental === true;

/** Lyrics of one LRCLIB record: synced when it has timed lines, else plain, else none. */
function lyricsOf(record) {
    if (record === null || typeof record !== 'object' || record.instrumental === true) return NONE;
    if (typeof record.syncedLyrics === 'string') {
        const parsed = parseLrc(record.syncedLyrics);
        if (parsed.lines.some((line) => line.text !== '')) return { kind: 'synced', ...parsed, source: SOURCE };
    }
    const plain = clean(record.plainLyrics).replace(/\r\n?/g, '\n');
    return plain === '' ? NONE : { kind: 'plain', text: plain, source: SOURCE };
}

const distanceOf = (record, durationSeconds) => (durationSeconds === null ? 0 : Math.abs(Number(record.duration) - durationSeconds));

/**
 * The best of several search results: synced before plain, then the duration closest to the
 * track. Results more than a few seconds off are other recordings and are not used.
 */
function bestMatch(records, durationSeconds) {
    const candidates = [];
    for (const record of Array.isArray(records) ? records : []) {
        const lyrics = lyricsOf(record);
        const distance = distanceOf(record, durationSeconds);
        if (lyrics.kind !== 'none' && distance <= DURATION_TOLERANCE_SECONDS) candidates.push({ lyrics, distance });
    }
    candidates.sort((a, b) => Number(b.lyrics.kind === 'synced') - Number(a.lyrics.kind === 'synced') || a.distance - b.distance);
    return candidates[0]?.lyrics ?? NONE;
}

/**
 * Whether a search result is the very recording asked for, listed as instrumental. A similar title
 * is not enough: "Song (Instrumental)" is another recording than "Song", which has a voice.
 */
function isInstrumentalRecording(record, { title, artist, durationSeconds }) {
    const same = (found, asked) => clean(found).toLowerCase() === asked.toLowerCase();
    return (
        isInstrumental(record) &&
        same(record.trackName, title) &&
        same(record.artistName, artist) &&
        distanceOf(record, durationSeconds) <= DURATION_TOLERANCE_SECONDS
    );
}

/**
 * Looks up lyrics on LRCLIB: first the exact record for title, artist, album and duration, then,
 * when that is missing or has no timing, the closest search result. Resolves with
 * `{ kind: 'none' }` when nothing matches. Throws CatalogError with RATE_LIMITED on HTTP 429 or
 * 503 (the `Retry-After` delay is on the error) and NETWORK or PARSE for other failures.
 *
 * A record LRCLIB calls instrumental has no lyrics and so counts as "none", unless the query has
 * `reportInstrumental`: then, when no lyrics turn up, the answer is `{ kind: 'instrumental' }` for
 * the exact record, or for a search result that is the same recording.
 */
export async function fetchSyncedLyrics(query, { fetch: fetchImpl = globalThis.fetch, userAgent = DEFAULT_USER_AGENT, signal } = {}) {
    const title = clean(query?.title);
    const artist = clean(query?.artist);
    if (title === '') return { ...NONE };
    const context = { fetchImpl, userAgent, signal };
    const durationSeconds = Number.isFinite(query.durationSeconds) ? Math.round(query.durationSeconds) : null;
    const reportInstrumental = query.reportInstrumental === true;

    let exact = NONE;
    let instrumental = false;
    if (artist !== '') {
        const record = await getJson(context, '/api/get', {
            track_name: title,
            artist_name: artist,
            album_name: clean(query.album),
            duration: durationSeconds,
        });
        exact = lyricsOf(record);
        if (exact.kind === 'synced') return exact;
        instrumental = reportInstrumental && isInstrumental(record);
    }

    let found;
    try {
        const records = await getJson(context, '/api/search', { track_name: title, artist_name: artist });
        found = bestMatch(records, durationSeconds);
        if (reportInstrumental && Array.isArray(records)) {
            instrumental ||= records.some((record) => isInstrumentalRecording(record, { title, artist, durationSeconds }));
        }
    } catch (error) {
        // Plain lyrics, or an exact record that is instrumental, in hand are worth more than a
        // failed attempt to find timed lyrics.
        if ((exact.kind === 'none' && !instrumental) || signal?.aborted) throw error;
        found = NONE;
    }
    const lyrics = found.kind === 'synced' || exact.kind === 'none' ? found : exact;
    if (lyrics.kind === 'none' && instrumental) return { kind: 'instrumental', source: SOURCE };
    return { ...lyrics };
}
