import { CatalogError } from './errors.js';
import { artistsOfGroup, parseItem, parseTracks, readAlbumByline } from './items.js';
import {
    asArray,
    hasExplicitBadge,
    isObject,
    proseOf,
    responsiveHeaderOf,
    runsOf,
    sectionsOf,
    splitGroups,
    textOf,
    thumbnailsOf,
    watchEndpointOf,
} from './nav.js';
import { parseShelf } from './shelves.js';

const LIST_ITEM = 'musicResponsiveListItemRenderer';

const trackShelfOf = (section) => section?.musicShelfRenderer ?? section?.musicPlaylistShelfRenderer;
const isTrackShelf = (section) => isObject(trackShelfOf(section));

function albumSections(response) {
    return asArray(sectionsOf(response).secondary?.contents);
}

/** Raw rows of the first track list among `sections`. */
function trackRows(sections) {
    const section = sections.find(isTrackShelf);
    return section ? asArray(trackShelfOf(section).contents) : [];
}

/**
 * An album page: header, track list, and the shelves under it ("Other versions" and the like).
 * Rows carry neither artwork nor, usually, the album artist; both come from the header.
 */
export function parseAlbum(ctx, response, id) {
    if (!isObject(response?.contents)) throw new CatalogError('NOT_FOUND', 'No album with this ID');
    const header = responsiveHeaderOf(response);
    const sections = albumSections(response);
    if (!header && sections.length === 0) throw new CatalogError('PARSE', 'Album response has no recognizable content');
    const trackIndex = sections.findIndex(isTrackShelf);
    if (!header) ctx.warn('musicResponsiveHeaderRenderer', 'Album header is missing');
    if (trackIndex < 0) ctx.warn('musicShelfRenderer', 'Album track list is missing');

    const title = textOf(header?.title);
    const byline = readAlbumByline(splitGroups(runsOf(header?.subtitle)));
    const artists = artistsOfGroup(runsOf(header?.straplineTextOne));
    const thumbnails = thumbnailsOf(header?.thumbnail);
    return {
        kind: 'album',
        id,
        title,
        artists,
        year: byline.year,
        albumType: byline.albumType,
        thumbnails,
        isExplicit: hasExplicitBadge(header?.subtitleBadge),
        description: proseOf(header?.description?.musicDescriptionShelfRenderer?.description),
        tracks: parseTracks(ctx, trackRows(sections), { artists, album: { id, name: title }, thumbnails }),
        shelves: sections
            .map((section, index) => (index === trackIndex ? null : parseShelf(ctx, section, index)))
            .filter((shelf) => shelf !== null),
    };
}

/**
 * ID of the playlist that holds the album's audio tracks (OLAK5uy_...), from the canonical
 * URL or, failing that, from the rows themselves.
 */
export function albumAudioPlaylistId(response) {
    try {
        const canonical = new URL(response?.microformat?.microformatDataRenderer?.urlCanonical);
        const list = canonical.searchParams.get('list');
        if (list) return list;
    } catch {
        // No usable canonical URL; the rows below name the same playlist.
    }
    for (const row of trackRows(albumSections(response))) {
        const title = row?.[LIST_ITEM]?.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text;
        const playlistId = watchEndpointOf(runsOf(title)[0]?.navigationEndpoint)?.playlistId;
        if (playlistId) return playlistId;
    }
    return null;
}

const setVideoIdOf = (row) => row?.[LIST_ITEM]?.playlistItemData?.playlistSetVideoId ?? null;

/**
 * Anonymous sessions get an album whose rows point at the music videos of its songs, which
 * can even be different recordings. The album's own playlist lists the audio tracks, entry by
 * entry under the same `playlistSetVideoId`, so each row is swapped for its audio version.
 * Rows without a counterpart stay as they are.
 */
export function withAudioVersions(ctx, album, response, audioResponse) {
    const setIdByVideoId = new Map();
    for (const row of trackRows(albumSections(response))) {
        const videoId = row?.[LIST_ITEM]?.playlistItemData?.videoId;
        if (videoId && setVideoIdOf(row)) setIdByVideoId.set(videoId, setVideoIdOf(row));
    }
    const { primary, secondary } = sectionsOf(audioResponse);
    const audioSections = [secondary, primary].flatMap((list) => asArray(list?.contents));
    const audioBySetId = new Map();
    for (const row of trackRows(audioSections)) {
        if (!setVideoIdOf(row)) continue;
        const track = parseItem(ctx, row);
        if (track?.kind === 'track' && !track.isVideo) audioBySetId.set(setVideoIdOf(row), track);
    }
    return {
        ...album,
        tracks: album.tracks.map((track) => {
            const audio = audioBySetId.get(setIdByVideoId.get(track.videoId));
            return audio ? { ...audio, album: track.album, thumbnails: track.thumbnails } : track;
        }),
    };
}
