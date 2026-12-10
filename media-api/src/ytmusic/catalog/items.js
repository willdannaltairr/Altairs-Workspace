import {
    PAGE_TYPE,
    asArray,
    browseEndpointOf,
    hasExplicitBadge,
    joinRuns,
    parseDuration,
    runsOf,
    splitGroups,
    textOf,
    thumbnailsOf,
    unwrap,
    watchEndpointOf,
} from './nav.js';
import { PLAYLIST_BROWSE_PREFIX } from './requests.js';

/**
 * Item parsers. Every renderer that shows one song, album, artist or playlist is first reduced
 * to an "entry" (title, endpoints, byline groups, artwork) and then classified by its endpoints
 * and page types. Label text is never used to decide what an item is, because it follows the
 * request language.
 */

// "Art track": the audio release of a song. Every other type is some kind of video.
const AUDIO_VIDEO_TYPE = 'MUSIC_VIDEO_TYPE_ATV';
const EPISODE_VIDEO_TYPE = 'MUSIC_VIDEO_TYPE_PODCAST_EPISODE';
const GREYED_OUT = 'MUSIC_ITEM_RENDERER_DISPLAY_POLICY_GREY_OUT';

const ARTIST_PAGES = new Set([PAGE_TYPE.ARTIST, PAGE_TYPE.USER_CHANNEL]);
// Listed next to music by the service, but outside this model: podcast shows and their episodes.
const UNSUPPORTED_PAGES = new Set([PAGE_TYPE.EPISODE, PAGE_TYPE.PODCAST]);
// Wrappers that sit in item lists without being items: paging markers, notices such as
// "Showing results for", the autoplay teaser of a queue, and podcast episodes.
const NON_ITEM_RENDERERS = new Set([
    'continuationItemRenderer',
    'messageRenderer',
    'showingResultsForRenderer',
    'didYouMeanRenderer',
    'automixPreviewVideoRenderer',
    'musicMultiRowListItemRenderer',
]);

// The one place a label is read: the service exposes the release type as text only. These three
// words are shared by many languages; anything else leaves `albumType` null.
const ALBUM_TYPES = new Map([
    ['album', 'album'],
    ['single', 'single'],
    ['ep', 'ep'],
]);
const YEAR = /^\D*((?:19|20)\d{2})\D*$/;
const DIGIT = /\p{Nd}/u;

const pageTypeOf = (run) => browseEndpointOf(run.navigationEndpoint)?.pageType ?? null;
const hasArtistLink = (group) => group.some((run) => ARTIST_PAGES.has(pageTypeOf(run)));
const hasLink = (group) => group.some((run) => browseEndpointOf(run.navigationEndpoint) !== null);

/** A lone unlinked run with a digit is a figure ("54M views", "35 songs", "2013"), not a name. */
const isFigure = (group) => group.length === 1 && !hasLink(group) && DIGIT.test(group[0].text);

/**
 * Names in one byline group. Linked runs are artists; unlinked runs count only at even
 * positions, which skips the joiners between names (", ", " & ", " und ", "、" ...).
 */
export function artistsOfGroup(group) {
    const artists = [];
    group.forEach((run, index) => {
        const name = run.text.trim();
        const browse = browseEndpointOf(run.navigationEndpoint);
        const linked = browse !== null && ARTIST_PAGES.has(browse.pageType);
        if (name !== '' && (linked || index % 2 === 0)) artists.push({ id: linked ? browse.id : null, name });
    });
    return artists;
}

/**
 * How many leading name groups are a type label ("Song", "Playlist") rather than a name.
 * `labelled` is true or false where the page parser knows the layout, and 'auto' otherwise:
 * then a label is assumed only when another name follows it.
 */
function labelOffset(names, labelled) {
    if (labelled === 'auto') return names.length >= 2 ? 1 : 0;
    return labelled ? 1 : 0;
}

function readTrackByline(groups, labelled) {
    let album = null;
    let durationSeconds = null;
    const rest = [];
    for (const group of groups) {
        const albumRun = group.find((run) => pageTypeOf(run) === PAGE_TYPE.ALBUM);
        const duration = group.length === 1 && !hasLink(group) ? parseDuration(group[0].text) : null;
        if (albumRun) album ??= { id: browseEndpointOf(albumRun.navigationEndpoint).id, name: albumRun.text.trim() };
        else if (duration !== null) durationSeconds ??= duration;
        else rest.push(group);
    }
    const linked = rest.find(hasArtistLink);
    if (linked) return { artists: artistsOfGroup(linked), album, durationSeconds };
    const names = rest.filter((group) => !isFigure(group));
    return { artists: artistsOfGroup(names[labelOffset(names, labelled)] ?? []), album, durationSeconds };
}

/** Album bylines read "[type] • [artists] • [year]" with any part missing; the type always comes first. */
export function readAlbumByline(groups) {
    let year = null;
    const rest = [];
    for (const group of groups) {
        const match = group.length === 1 && !hasLink(group) ? YEAR.exec(group[0].text.trim()) : null;
        if (match && year === null) year = Number(match[1]);
        else rest.push(group);
    }
    const names = rest.filter((group) => !hasArtistLink(group) && !isFigure(group));
    return {
        year,
        albumType: ALBUM_TYPES.get(joinRuns(names[0] ?? []).toLowerCase()) ?? null,
        artists: artistsOfGroup(rest.find(hasArtistLink) ?? names[1] ?? []),
    };
}

function readPlaylistAuthor(groups, labelled) {
    const linked = groups.find(hasArtistLink);
    if (linked) return joinRuns(linked);
    const names = groups.filter((group) => !isFigure(group));
    const author = names[labelOffset(names, labelled)];
    return author ? joinRuns(author) : null;
}

/** The line under an artist's name: everything after the type label, or a lone figure. */
function readArtistSubtitle(groups) {
    const lines = groups.map(joinRuns);
    if (lines.length >= 2) return lines.slice(1).join(' • ');
    return lines.length === 1 && DIGIT.test(lines[0]) ? lines[0] : null;
}

function isVideo(videoType, thumbnails) {
    if (videoType) return videoType !== AUDIO_VIDEO_TYPE;
    // No type on the endpoint: videos carry 16:9 stills, songs square covers.
    const [thumbnail] = thumbnails;
    return thumbnail !== undefined && thumbnail.width > thumbnail.height;
}

const copyRefs = (refs) => refs.map((ref) => ({ ...ref }));

function requireTitle(entry) {
    if (entry.title === '') throw new Error('Item has no title');
    return entry.title;
}

function buildTrack(entry, { labelled, artists = [], album = null, thumbnails = [] }) {
    if (entry.unavailable || entry.watch.videoType === EPISODE_VIDEO_TYPE) return null;
    const byline = readTrackByline(entry.groups, labelled);
    const artwork = entry.thumbnails.length > 0 ? entry.thumbnails : copyRefs(thumbnails);
    return {
        kind: 'track',
        videoId: entry.watch.videoId,
        title: requireTitle(entry),
        artists: byline.artists.length > 0 ? byline.artists : copyRefs(artists),
        album: byline.album ?? (album ? { ...album } : null),
        durationSeconds: entry.durationSeconds ?? byline.durationSeconds,
        thumbnails: artwork,
        isExplicit: entry.isExplicit,
        isVideo: isVideo(entry.watch.videoType, artwork),
    };
}

function buildAlbum(entry, { artists = [] }) {
    const byline = readAlbumByline(entry.groups);
    return {
        kind: 'album',
        id: entry.browse.id,
        title: requireTitle(entry),
        artists: byline.artists.length > 0 ? byline.artists : copyRefs(artists),
        year: byline.year,
        albumType: byline.albumType,
        thumbnails: entry.thumbnails,
        isExplicit: entry.isExplicit,
    };
}

function buildArtist(entry) {
    return {
        kind: 'artist',
        id: entry.browse.id,
        name: requireTitle(entry),
        thumbnails: entry.thumbnails,
        subtitle: readArtistSubtitle(entry.groups),
    };
}

export function stripPlaylistPrefix(browseId) {
    return browseId.startsWith(PLAYLIST_BROWSE_PREFIX) ? browseId.slice(PLAYLIST_BROWSE_PREFIX.length) : browseId;
}

function buildPlaylist(entry, { labelled }) {
    return {
        kind: 'playlist',
        id: stripPlaylistPrefix(entry.browse.id),
        title: requireTitle(entry),
        author: readPlaylistAuthor(entry.groups, labelled),
        // Lists give the size only as localized text that cannot be told apart from a view count.
        trackCount: null,
        thumbnails: entry.thumbnails,
    };
}

function buildItem(ctx, entry, options) {
    if (entry.watch) return buildTrack(entry, options);
    const pageType = entry.browse?.pageType ?? null;
    if (ARTIST_PAGES.has(pageType)) return buildArtist(entry);
    if (pageType === PAGE_TYPE.ALBUM) return buildAlbum(entry, options);
    if (pageType === PAGE_TYPE.PLAYLIST) return buildPlaylist(entry, options);
    if (UNSUPPORTED_PAGES.has(pageType)) return null;
    if (pageType !== null) {
        ctx.unknown(pageType, 'Item with an unknown page type skipped');
        return null;
    }
    throw new Error('Item has neither a watch nor a browse endpoint');
}

function listItemEntry(renderer) {
    const columns = asArray(renderer.flexColumns).map((column) => runsOf(column?.musicResponsiveListItemFlexColumnRenderer?.text));
    const titleRuns = columns[0] ?? [];
    const titleEndpoint = titleRuns[0]?.navigationEndpoint;
    const browse = browseEndpointOf(renderer.navigationEndpoint) ?? browseEndpointOf(titleEndpoint);
    let watch = watchEndpointOf(renderer.navigationEndpoint) ?? watchEndpointOf(titleEndpoint);
    if (!watch && !browse) {
        // Rows without an endpoint of their own still say what they play.
        const playButton = renderer.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer;
        const videoId = renderer.playlistItemData?.videoId;
        watch =
            watchEndpointOf(playButton?.playNavigationEndpoint) ??
            (typeof videoId === 'string' && videoId !== '' ? { videoId, playlistId: null, videoType: null } : null);
    }
    const fixedColumn = asArray(renderer.fixedColumns)[0]?.musicResponsiveListItemFixedColumnRenderer;
    return {
        title: joinRuns(titleRuns),
        watch,
        browse,
        groups: columns.slice(1).flatMap(splitGroups),
        durationSeconds: parseDuration(textOf(fixedColumn?.text)),
        thumbnails: thumbnailsOf(renderer.thumbnail),
        isExplicit: hasExplicitBadge(renderer.badges),
        unavailable: renderer.musicItemRendererDisplayPolicy === GREYED_OUT,
    };
}

function twoRowEntry(renderer) {
    const titleRuns = runsOf(renderer.title);
    const titleEndpoint = titleRuns[0]?.navigationEndpoint;
    return {
        title: joinRuns(titleRuns),
        watch: watchEndpointOf(renderer.navigationEndpoint) ?? watchEndpointOf(titleEndpoint),
        browse: browseEndpointOf(renderer.navigationEndpoint) ?? browseEndpointOf(titleEndpoint),
        groups: splitGroups(runsOf(renderer.subtitle)),
        durationSeconds: null,
        thumbnails: thumbnailsOf(renderer.thumbnailRenderer),
        isExplicit: hasExplicitBadge(renderer.subtitleBadges),
        unavailable: renderer.musicItemRendererDisplayPolicy === GREYED_OUT,
    };
}

function cardEntry(card) {
    const titleRuns = runsOf(card.title);
    const titleEndpoint = titleRuns[0]?.navigationEndpoint;
    return {
        title: joinRuns(titleRuns),
        watch: watchEndpointOf(titleEndpoint) ?? watchEndpointOf(card.onTap),
        browse: browseEndpointOf(titleEndpoint) ?? browseEndpointOf(card.onTap),
        groups: splitGroups(runsOf(card.subtitle)),
        durationSeconds: null,
        thumbnails: thumbnailsOf(card.thumbnail),
        isExplicit: hasExplicitBadge(card.subtitleBadges ?? card.badges),
        unavailable: false,
    };
}

function panelVideoEntry(renderer) {
    const videoId = renderer.videoId;
    const byline = runsOf(renderer.longBylineText);
    return {
        title: textOf(renderer.title),
        watch:
            watchEndpointOf(renderer.navigationEndpoint) ??
            (typeof videoId === 'string' && videoId !== '' ? { videoId, playlistId: null, videoType: null } : null),
        browse: null,
        groups: splitGroups(byline.length > 0 ? byline : runsOf(renderer.shortBylineText)),
        durationSeconds: parseDuration(textOf(renderer.lengthText)),
        thumbnails: thumbnailsOf(renderer.thumbnail),
        isExplicit: hasExplicitBadge(renderer.badges),
        unavailable: false,
    };
}

// `labelled` defaults per renderer: list rows carry no type label except in unfiltered search
// (the search parser says so), cards under a shelf sometimes do, the top-result card always does.
const ENTRY_READERS = {
    musicResponsiveListItemRenderer: { read: listItemEntry, labelled: false },
    musicTwoRowItemRenderer: { read: twoRowEntry, labelled: 'auto' },
    musicCardShelfRenderer: { read: cardEntry, labelled: true },
    playlistPanelVideoRenderer: { read: panelVideoEntry, labelled: false },
    playlistPanelVideoWrapperRenderer: {
        read: (wrapper) => panelVideoEntry(wrapper.primaryRenderer?.playlistPanelVideoRenderer ?? {}),
        labelled: false,
    },
};

/**
 * Parses one item wrapper into a Track, AlbumSummary, ArtistSummary or PlaylistSummary.
 * Returns null for things that are not items or have no place in the model; a malformed item is
 * reported through `ctx` and skipped as well.
 *
 * Options: `labelled` (see ENTRY_READERS), and `artists`, `album`, `thumbnails` as fallbacks for
 * items shown inside a page that already implies them (album rows, an artist's releases).
 */
export function parseItem(ctx, wrapper, options = {}) {
    const [name, renderer] = unwrap(wrapper);
    if (name === null) {
        ctx.warn(null, 'Item wrapper holds no renderer');
        return null;
    }
    const reader = Object.hasOwn(ENTRY_READERS, name) ? ENTRY_READERS[name] : null;
    if (!reader) {
        if (!NON_ITEM_RENDERERS.has(name)) ctx.unknown(name);
        return null;
    }
    const settings = { ...options, labelled: options.labelled ?? reader.labelled };
    return ctx.guard(name, () => buildItem(ctx, reader.read(renderer), settings));
}

export function parseItems(ctx, wrappers, options) {
    return asArray(wrappers)
        .map((wrapper) => parseItem(ctx, wrapper, options))
        .filter((item) => item !== null);
}

/** Like parseItems, for lists that can only hold tracks (album, playlist, queue). */
export function parseTracks(ctx, wrappers, options) {
    return parseItems(ctx, wrappers, options).filter((item) => item.kind === 'track');
}
