import { CatalogError } from './errors.js';
import { parseItems } from './items.js';
import {
    PAGE_TYPE,
    asArray,
    browseEndpointOf,
    continuationItemToken,
    continuationOf,
    isObject,
    runsOf,
    sectionsOf,
    slugify,
    textOf,
    unwrap,
} from './nav.js';

const CARD_ITEM = 'musicTwoRowItemRenderer';
const DISCOGRAPHY_PREFIX = 'MPAD';
const ARTIST_PAGES = new Set([PAGE_TYPE.ARTIST, PAGE_TYPE.USER_CHANNEL]);

function carouselParts(shelf) {
    const header = shelf.header?.musicCarouselShelfBasicHeaderRenderer;
    const title = textOf(header?.title);
    const titleLink = browseEndpointOf(runsOf(header?.title)[0]?.navigationEndpoint);
    const contents = asArray(shelf.contents);
    return {
        title,
        // A carousel shows either cover cards or, as in "Quick picks", columns of list rows.
        layout: contents.some((wrapper) => unwrap(wrapper)[0] === CARD_ITEM) ? 'cards' : 'tracks',
        contents,
        // The "more" button of some shelves starts playback instead; only a browse target counts.
        more: browseEndpointOf(header?.moreContentButton?.buttonRenderer?.navigationEndpoint),
        continuation: null,
        // A shelf titled with a link to an artist ("More from ...") lists that artist's releases.
        owner: titleLink !== null && ARTIST_PAGES.has(titleLink.pageType) && title !== '' ? { id: titleLink.id, name: title } : null,
    };
}

function listShelfParts(shelf) {
    const contents = asArray(shelf.contents);
    return {
        title: textOf(shelf.title),
        layout: 'tracks',
        contents,
        more: browseEndpointOf(shelf.bottomEndpoint),
        continuation: continuationItemToken(contents) ?? continuationOf(shelf),
        owner: null,
    };
}

function gridParts(grid) {
    return {
        title: textOf(grid.header?.gridHeaderRenderer?.title),
        layout: 'cards',
        contents: asArray(grid.items),
        more: null,
        continuation: continuationOf(grid),
        owner: null,
    };
}

/** Renderers that hold a titled run of items, reduced to the same parts. */
const SHELF_READERS = {
    musicCarouselShelfRenderer: carouselParts,
    musicShelfRenderer: listShelfParts,
    musicPlaylistShelfRenderer: listShelfParts,
    gridRenderer: gridParts,
};

// Sections that are not shelves: page headers, prose, sign-in prompts, empty-state messages.
const NON_SHELF_RENDERERS = new Set([
    'musicResponsiveHeaderRenderer',
    'musicDescriptionShelfRenderer',
    'musicTastebuilderShelfRenderer',
    'messageRenderer',
    'continuationItemRenderer',
]);

export const isShelfRenderer = (name) => name !== null && Object.hasOwn(SHELF_READERS, name);

/** The parts of a shelf-like section, or null (unknown renderers are reported once). */
export function readShelf(ctx, wrapper) {
    const [name, renderer] = unwrap(wrapper);
    if (name === null) return null;
    if (!Object.hasOwn(SHELF_READERS, name)) {
        if (!NON_SHELF_RENDERERS.has(name)) ctx.unknown(name);
        return null;
    }
    return { name, ...SHELF_READERS[name](renderer) };
}

/**
 * One section as a Shelf, or null when it is not a shelf or none of its items could be used.
 * `index` is the section's position on the page; together with the title it forms the shelf ID.
 */
export function parseShelf(ctx, wrapper, index, itemOptions) {
    const parts = readShelf(ctx, wrapper);
    if (!parts) return null;
    const items = parseItems(ctx, parts.contents, parts.owner ? { artists: [parts.owner], ...itemOptions } : itemOptions);
    if (items.length === 0) return null;
    const slug = slugify(parts.title);
    return {
        id: slug === '' ? String(index) : `${index}-${slug}`,
        title: parts.title,
        layout: parts.layout,
        items,
        more: parts.more ? { browseId: parts.more.id, params: parts.more.params } : null,
    };
}

export function parseShelves(ctx, wrappers, itemOptions) {
    return asArray(wrappers)
        .map((wrapper, index) => parseShelf(ctx, wrapper, index, itemOptions))
        .filter((shelf) => shelf !== null);
}

/** A discography page is addressed by its artist's ID and titled with the artist's name. */
function discographyArtist(response, browseId) {
    const name = textOf(response?.header?.musicHeaderRenderer?.title);
    if (!browseId.startsWith(DISCOGRAPHY_PREFIX) || name === '') return null;
    return { id: browseId.slice(DISCOGRAPHY_PREFIX.length), name };
}

/**
 * The page behind a shelf's "more" link: a grid of releases, a list of videos, or a playlist.
 * All of them become one flat page of items. A page that is one long grid or list carries its
 * continuation, which parseShelfContinuation reads; a page of several shelves cannot say which
 * of them it would continue, so it has none.
 */
export function parseShelfPage(ctx, response, browseId) {
    const { primary, secondary, direct } = sectionsOf(response);
    // Links built from a page snapshot answer with an empty tab once the snapshot is gone.
    if (!primary && !secondary && !direct) throw new CatalogError('NOT_FOUND', 'Nothing found behind this shelf');
    const sections = [primary, secondary, direct].flatMap((list) => asArray(list?.contents));
    const shelves = sections.map((wrapper) => readShelf(ctx, wrapper)).filter((parts) => parts !== null);
    if (shelves.length === 0) {
        const recognized = sections.length === 0 || sections.some((wrapper) => NON_SHELF_RENDERERS.has(unwrap(wrapper)[0]));
        if (!recognized) throw new CatalogError('PARSE', 'Shelf page has no recognizable content');
        return { items: [], continuation: null };
    }
    const artist = discographyArtist(response, browseId);
    const items = shelves.flatMap((parts) => parseItems(ctx, parts.contents, artist ? { artists: [artist] } : {}));
    const [only] = shelves;
    return { items, continuation: shelves.length === 1 ? only.continuation : null };
}

/**
 * The page after a shelf page: more cards of a grid, or more rows of a list, in the current
 * "appended items" shape or the classic one. Releases on these pages of a discography name no
 * artist: the first page takes the artist from its header, which later pages do not have.
 */
export function parseShelfContinuation(ctx, response) {
    const appended = asArray(response?.onResponseReceivedActions)
        .map((action) => action?.appendContinuationItemsAction?.continuationItems)
        .find(Array.isArray);
    if (appended) return { items: parseItems(ctx, appended), continuation: continuationItemToken(appended) };

    const continued = response?.continuationContents;
    const grid = continued?.gridContinuation;
    if (isObject(grid)) {
        return { items: parseItems(ctx, grid.items), continuation: continuationItemToken(grid.items) ?? continuationOf(grid) };
    }
    const list = continued?.musicPlaylistShelfContinuation ?? continued?.musicShelfContinuation;
    if (isObject(list)) {
        return { items: parseItems(ctx, list.contents), continuation: continuationItemToken(list.contents) ?? continuationOf(list) };
    }
    throw new CatalogError('PARSE', 'Shelf continuation has no items');
}
