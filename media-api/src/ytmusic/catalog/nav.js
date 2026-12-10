/**
 * Small, total helpers for walking InnerTube renderers. Every function accepts missing or
 * malformed input and answers with an empty value instead of throwing.
 */

export const PAGE_TYPE = Object.freeze({
    ARTIST: 'MUSIC_PAGE_TYPE_ARTIST',
    USER_CHANNEL: 'MUSIC_PAGE_TYPE_USER_CHANNEL',
    ALBUM: 'MUSIC_PAGE_TYPE_ALBUM',
    PLAYLIST: 'MUSIC_PAGE_TYPE_PLAYLIST',
    LYRICS: 'MUSIC_PAGE_TYPE_TRACK_LYRICS',
    RELATED: 'MUSIC_PAGE_TYPE_TRACK_RELATED',
    EPISODE: 'MUSIC_PAGE_TYPE_NON_MUSIC_AUDIO_TRACK_PAGE',
    PODCAST: 'MUSIC_PAGE_TYPE_PODCAST_SHOW_DETAIL_PAGE',
});

const EXPLICIT_BADGE = 'MUSIC_EXPLICIT_BADGE';
const BYLINE_SEPARATOR = '•';
const DURATION = /^(\d{1,3})([:.])(\d{2})(?:\2(\d{2}))?$/;

export const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

export const asArray = (value) => (Array.isArray(value) ? value : []);

/** The single `[rendererName, renderer]` pair of a wrapper such as `{ musicTwoRowItemRenderer: {...} }`. */
export function unwrap(wrapper) {
    if (!isObject(wrapper)) return [null, null];
    const [name] = Object.keys(wrapper);
    return name !== undefined && isObject(wrapper[name]) ? [name, wrapper[name]] : [null, null];
}

/** Runs of a text node, keeping only well-formed ones. `simpleText` counts as one run. */
export function runsOf(text) {
    if (!isObject(text)) return [];
    if (typeof text.simpleText === 'string') return [{ text: text.simpleText }];
    return asArray(text.runs).filter((run) => isObject(run) && typeof run.text === 'string');
}

export function textOf(text) {
    return runsOf(text)
        .map((run) => run.text)
        .join('')
        .trim();
}

export const joinRuns = (runs) =>
    runs
        .map((run) => run.text)
        .join('')
        .trim();

/**
 * Prose such as a description, or null when there is none. Link runs show a shortened address;
 * the full one is used instead so that source attributions stay intact.
 */
export function proseOf(text) {
    const prose = runsOf(text)
        .map((run) => (typeof run.navigationEndpoint?.urlEndpoint?.url === 'string' ? run.navigationEndpoint.urlEndpoint.url : run.text))
        .join('')
        .replace(/\r\n?/g, '\n')
        .trim();
    return prose === '' ? null : prose;
}

/** Splits a byline into its " • " separated groups of runs; empty groups are dropped. */
export function splitGroups(runs) {
    const groups = [[]];
    for (const run of runs) {
        if (run.text.trim() === BYLINE_SEPARATOR) groups.push([]);
        else groups.at(-1).push(run);
    }
    return groups.filter((group) => joinRuns(group) !== '');
}

export function browseEndpointOf(endpoint) {
    const browse = endpoint?.browseEndpoint;
    if (!isObject(browse) || typeof browse.browseId !== 'string' || browse.browseId === '') return null;
    const pageType = browse.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType;
    return {
        id: browse.browseId,
        params: typeof browse.params === 'string' ? browse.params : null,
        pageType: typeof pageType === 'string' ? pageType : null,
    };
}

export function watchEndpointOf(endpoint) {
    const watch = endpoint?.watchEndpoint;
    if (!isObject(watch) || typeof watch.videoId !== 'string' || watch.videoId === '') return null;
    const videoType = watch.watchEndpointMusicSupportedConfigs?.watchEndpointMusicConfig?.musicVideoType;
    return {
        videoId: watch.videoId,
        playlistId: typeof watch.playlistId === 'string' ? watch.playlistId : null,
        videoType: typeof videoType === 'string' ? videoType : null,
    };
}

/** A thumbnail with an https URL (protocol-relative ones are completed); anything else is dropped. */
function normalizeThumbnail(thumbnail) {
    if (!isObject(thumbnail) || typeof thumbnail.url !== 'string') return null;
    const url = thumbnail.url.startsWith('//') ? `https:${thumbnail.url}` : thumbnail.url;
    if (!url.startsWith('https://')) return null;
    return {
        url,
        width: Number.isFinite(thumbnail.width) ? thumbnail.width : 0,
        height: Number.isFinite(thumbnail.height) ? thumbnail.height : 0,
    };
}

/** Thumbnails of a `{ thumbnails: [...] }` holder or of a musicThumbnailRenderer wrapper, smallest first. */
export function thumbnailsOf(holder) {
    const list = holder?.thumbnails ?? holder?.musicThumbnailRenderer?.thumbnail?.thumbnails;
    return asArray(list)
        .map(normalizeThumbnail)
        .filter(Boolean)
        .sort((a, b) => a.width - b.width);
}

export function hasExplicitBadge(badges) {
    return asArray(badges).some((badge) => badge?.musicInlineBadgeRenderer?.icon?.iconType === EXPLICIT_BADGE);
}

/** "3:45", "1:02:03" and the dotted forms some languages use ("3.45") as seconds; null for anything else. */
export function parseDuration(text) {
    const match = DURATION.exec(String(text ?? '').trim());
    if (!match) return null;
    const [first, second, third] = [match[1], match[3], match[4]].map((part) => (part === undefined ? null : Number(part)));
    return third === null ? first * 60 + second : first * 3600 + second * 60 + third;
}

/**
 * Continuation token of a shelf, panel or section list. Covers the classic
 * `continuations[].next(Radio)ContinuationData` shape.
 */
export function continuationOf(holder) {
    for (const entry of asArray(holder?.continuations)) {
        const token = (entry?.nextContinuationData ?? entry?.nextRadioContinuationData)?.continuation;
        if (typeof token === 'string' && token !== '') return token;
    }
    return null;
}

/** Token of a trailing `continuationItemRenderer`, the shape long playlists use. */
export function continuationItemToken(items) {
    for (const item of asArray(items)) {
        const token = item?.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token;
        if (typeof token === 'string' && token !== '') return token;
    }
    return null;
}

/** Section wrappers of a browse page, whichever column layout it uses. */
export function sectionsOf(response) {
    const contents = response?.contents;
    const tabs = (contents?.singleColumnBrowseResultsRenderer ?? contents?.twoColumnBrowseResultsRenderer)?.tabs;
    const primary = asArray(tabs)[0]?.tabRenderer?.content?.sectionListRenderer;
    const secondary = contents?.twoColumnBrowseResultsRenderer?.secondaryContents?.sectionListRenderer;
    const direct = contents?.sectionListRenderer;
    return {
        primary: isObject(primary) ? primary : null,
        secondary: isObject(secondary) ? secondary : null,
        direct: isObject(direct) ? direct : null,
    };
}

/** The header that album and playlist pages place first in their main column. */
export function responsiveHeaderOf(response) {
    for (const section of asArray(sectionsOf(response).primary?.contents)) {
        if (isObject(section?.musicResponsiveHeaderRenderer)) return section.musicResponsiveHeaderRenderer;
    }
    return null;
}

/** Lowercase, dash-separated form of a title; letters and digits of any script are kept. */
export function slugify(text) {
    return String(text ?? '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-+|-+$/g, '');
}
