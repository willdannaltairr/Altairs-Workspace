import { CatalogError } from './errors.js';
import { parseTracks, stripPlaylistPrefix } from './items.js';
import {
    asArray,
    continuationItemToken,
    continuationOf,
    isObject,
    joinRuns,
    proseOf,
    responsiveHeaderOf,
    runsOf,
    sectionsOf,
    splitGroups,
    textOf,
    thumbnailsOf,
} from './nav.js';

// Digits with optional thousands grouping; `\s` covers the no-break spaces some languages group with.
const WHOLE_NUMBER = /\d{1,3}(?:[.,\s]\d{3})+|\d+/g;

/** The one whole number in a text such as "34 songs" or "1,234 songs"; null when unsure ("1.2K"). */
function parseCount(text) {
    const numbers = text.match(WHOLE_NUMBER) ?? [];
    return numbers.length === 1 ? Number(numbers[0].replace(/\D/g, '')) : null;
}

/**
 * The header's second line reads "[views •] N songs • duration". The count sits right before
 * the duration; a line with a single part does not say which figure it is.
 */
function headerTrackCount(header) {
    const groups = splitGroups(runsOf(header?.secondSubtitle));
    return groups.length >= 2 ? parseCount(joinRuns(groups.at(-2))) : null;
}

function playlistShelfOf(response) {
    const { primary, secondary } = sectionsOf(response);
    const sections = [secondary, primary].flatMap((list) => asArray(list?.contents));
    return sections.map((section) => section?.musicPlaylistShelfRenderer).find(isObject) ?? null;
}

/**
 * A playlist page with its first batch of tracks. The continuation is the one inside the
 * track shelf; the page-level one only loads suggestions and is ignored.
 */
export function parsePlaylist(ctx, response, id) {
    if (!isObject(response?.contents)) throw new CatalogError('NOT_FOUND', 'No playlist with this ID');
    const header = responsiveHeaderOf(response);
    const shelf = playlistShelfOf(response);
    if (!header && !shelf) throw new CatalogError('PARSE', 'Playlist response has no recognizable content');
    if (!header) ctx.warn('musicResponsiveHeaderRenderer', 'Playlist header is missing');
    if (!shelf) ctx.warn('musicPlaylistShelfRenderer', 'Playlist track list is missing');

    const rows = asArray(shelf?.contents);
    const tracks = parseTracks(ctx, rows);
    const continuation = continuationItemToken(rows) ?? continuationOf(shelf);
    const author = header?.facepile?.avatarStackViewModel?.text?.content;
    return {
        kind: 'playlist',
        id: typeof shelf?.playlistId === 'string' && shelf.playlistId !== '' ? shelf.playlistId : stripPlaylistPrefix(id),
        title: textOf(header?.title),
        author: typeof author === 'string' && author.trim() !== '' ? author.trim() : null,
        trackCount: headerTrackCount(header) ?? (continuation === null ? tracks.length : null),
        thumbnails: thumbnailsOf(header?.thumbnail),
        description: proseOf(header?.description?.musicDescriptionShelfRenderer?.description),
        tracks,
        continuation,
    };
}

/** More rows of a track list: appended items in the current shape, a shelf continuation in the classic one. */
export function parsePlaylistContinuation(ctx, response) {
    const appended = asArray(response?.onResponseReceivedActions)
        .map((action) => action?.appendContinuationItemsAction?.continuationItems)
        .find(Array.isArray);
    if (appended) return { items: parseTracks(ctx, appended), continuation: continuationItemToken(appended) };

    const continued = response?.continuationContents;
    const shelf = continued?.musicPlaylistShelfContinuation ?? continued?.musicShelfContinuation;
    if (!isObject(shelf)) throw new CatalogError('PARSE', 'Playlist continuation has no rows');
    return {
        items: parseTracks(ctx, shelf.contents),
        continuation: continuationItemToken(shelf.contents) ?? continuationOf(shelf),
    };
}
