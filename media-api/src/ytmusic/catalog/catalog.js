import { Session } from '../session.js';
import { assertVideoId } from '../url.js';
import { albumAudioPlaylistId, parseAlbum, withAudioVersions } from './album.js';
import { parseArtist } from './artist.js';
import { ParseContext } from './context.js';
import { parseHome, parseHomeContinuation } from './home.js';
import { parseLyricsPage } from './lyrics.js';
import { parsePlaylist, parsePlaylistContinuation } from './playlist.js';
import { parseRadio, parseRadioContinuation } from './radio.js';
import { parseRelated } from './related.js';
import {
    browseContinuationRequest,
    browseRequest,
    playlistBrowseId,
    radioContinuationRequest,
    radioRequest,
    searchContinuationRequest,
    searchRequest,
    suggestionsRequest,
} from './requests.js';
import { parseSearch, parseSearchContinuation, parseSuggestions } from './search.js';
import { parseShelfContinuation, parseShelfPage } from './shelves.js';
import { sendRequest } from './transport.js';

const HOME_BROWSE_ID = 'FEmusic_home';

/** IDs and continuation tokens go into requests as they are; an empty one would silently fetch the home page. */
function requireText(name, value) {
    if (typeof value !== 'string' || value.trim() === '') throw new TypeError(`${name} must be a non-empty string`);
    return value;
}

/**
 * Anonymous YouTube Music catalogue. Every method sends one request (album: up to two) as the
 * WEB_REMIX client and returns plain data shaped as declared in types/index.d.ts.
 */
export class MusicCatalog {
    #fetch;
    #session;
    #onWarning;

    /**
     * `session` shares a visitor ID (and its locale) with a StreamExtractor; without one a session is
     * created for `locale`, which defaults to the system locale. `onWarning` hears about skipped items.
     */
    constructor({ fetch: fetchImpl = globalThis.fetch, session = null, locale, onWarning = null } = {}) {
        this.#fetch = fetchImpl;
        this.#session = session ?? new Session({ fetch: fetchImpl, locale });
        this.#onWarning = onWarning;
    }

    #context(operation) {
        return new ParseContext(operation, this.#onWarning);
    }

    #send(request, signal) {
        return sendRequest({ fetch: this.#fetch, session: this.#session, signal }, request);
    }

    async search(query, { filter = null, signal } = {}) {
        if (typeof query !== 'string') throw new TypeError('query must be a string');
        const request = searchRequest(query.trim(), filter ?? null);
        const results = { query, filter: filter ?? null };
        if (query.trim() === '') return { ...results, topResult: null, items: [], continuation: null };
        return parseSearch(this.#context('search'), await this.#send(request, signal), results);
    }

    async searchMore(continuation, { signal } = {}) {
        const request = searchContinuationRequest(requireText('continuation', continuation));
        return parseSearchContinuation(this.#context('searchMore'), await this.#send(request, signal));
    }

    async suggestions(input, { signal } = {}) {
        if (typeof input !== 'string') throw new TypeError('input must be a string');
        if (input.trim() === '') return [];
        return parseSuggestions(this.#context('suggestions'), await this.#send(suggestionsRequest(input), signal));
    }

    async home({ signal } = {}) {
        return parseHome(this.#context('home'), await this.#send(browseRequest(HOME_BROWSE_ID), signal));
    }

    async homeMore(continuation, { signal } = {}) {
        const request = browseContinuationRequest(requireText('continuation', continuation));
        return parseHomeContinuation(this.#context('homeMore'), await this.#send(request, signal));
    }

    async album(id, { signal } = {}) {
        const ctx = this.#context('album');
        const response = await this.#send(browseRequest(requireText('id', id)), signal);
        const album = parseAlbum(ctx, response, id);
        const audioPlaylistId = albumAudioPlaylistId(response);
        if (audioPlaylistId === null || !album.tracks.some((track) => track.isVideo)) return album;
        try {
            const audioResponse = await this.#send(browseRequest(playlistBrowseId(audioPlaylistId)), signal);
            return withAudioVersions(ctx, album, response, audioResponse);
        } catch (error) {
            if (signal?.aborted) throw error;
            // The album itself is complete; it merely keeps the video versions of its tracks.
            ctx.warn(null, `Audio versions of the album tracks are unavailable: ${error.message}`);
            return album;
        }
    }

    async artist(id, { signal } = {}) {
        const response = await this.#send(browseRequest(requireText('id', id)), signal);
        return parseArtist(this.#context('artist'), response, id);
    }

    async playlist(id, { signal } = {}) {
        const response = await this.#send(browseRequest(playlistBrowseId(requireText('id', id))), signal);
        return parsePlaylist(this.#context('playlist'), response, id);
    }

    async playlistMore(continuation, { signal } = {}) {
        const request = browseContinuationRequest(requireText('continuation', continuation));
        return parsePlaylistContinuation(this.#context('playlistMore'), await this.#send(request, signal));
    }

    async shelfMore(more, { signal } = {}) {
        const request = browseRequest(requireText('more.browseId', more?.browseId), more.params ?? null);
        return parseShelfPage(this.#context('shelfMore'), await this.#send(request, signal), more.browseId);
    }

    async shelfMoreNext(continuation, { signal } = {}) {
        const request = browseContinuationRequest(requireText('continuation', continuation));
        return parseShelfContinuation(this.#context('shelfMoreNext'), await this.#send(request, signal));
    }

    async radio(videoId, { playlistId = null, signal } = {}) {
        assertVideoId(videoId);
        const request = radioRequest(videoId, playlistId === null ? null : requireText('playlistId', playlistId));
        return parseRadio(this.#context('radio'), await this.#send(request, signal), videoId);
    }

    async radioMore(continuation, { signal } = {}) {
        const request = radioContinuationRequest(requireText('continuation', continuation));
        return parseRadioContinuation(this.#context('radioMore'), await this.#send(request, signal));
    }

    async related(relatedId, { signal } = {}) {
        const response = await this.#send(browseRequest(requireText('relatedId', relatedId)), signal);
        return parseRelated(this.#context('related'), response);
    }

    async lyrics(lyricsId, { signal } = {}) {
        return parseLyricsPage(await this.#send(browseRequest(requireText('lyricsId', lyricsId)), signal));
    }
}
