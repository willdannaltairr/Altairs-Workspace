import { CatalogError } from './errors.js';
import { parseItem, parseItems } from './items.js';
import { asArray, continuationOf, isObject, textOf, unwrap } from './nav.js';
import { isShelfRenderer, readShelf } from './shelves.js';

const SUGGESTION = 'searchSuggestionRenderer';
// The suggestions endpoint also previews a few matching items; only the query strings are wanted.
const SUGGESTION_PREVIEWS = new Set(['musicResponsiveListItemRenderer', 'musicTwoRowItemRenderer']);

const sameItem = (a, b) => a.kind === b.kind && (a.kind === 'track' ? a.videoId === b.videoId : a.id === b.id);

/**
 * Search results. Without a filter the service answers with a top-result card followed by a
 * ranked run of single-item sections; with a filter, with one shelf that can be continued.
 * Some answers nest a shelf where a single item is expected; its rows join the list in place.
 */
export function parseSearch(ctx, response, { query, filter }) {
    const tabs = response?.contents?.tabbedSearchResultsRenderer?.tabs;
    const sectionList = asArray(tabs)[0]?.tabRenderer?.content?.sectionListRenderer;
    if (!isObject(sectionList)) throw new CatalogError('PARSE', 'Search response has no result list');

    // Rows of a filtered shelf start with the artist. Shelves of an unfiltered answer come in
    // more than one layout, so whether a row starts with its type label is judged per row.
    const shelfRows = { labelled: filter === null ? 'auto' : false };
    const items = [];
    const shelves = [];
    let looseItems = 0;
    const collect = (entries, itemOptions) => {
        for (const entry of asArray(entries)) {
            if (isShelfRenderer(unwrap(entry)[0])) {
                const shelf = readShelf(ctx, entry);
                shelves.push(shelf);
                items.push(...parseItems(ctx, shelf.contents, shelfRows));
                continue;
            }
            const item = parseItem(ctx, entry, itemOptions);
            if (item === null) continue;
            items.push(item);
            looseItems += 1;
        }
    };

    let topResult = null;
    for (const section of asArray(sectionList.contents)) {
        const [name, renderer] = unwrap(section);
        if (name === 'musicCardShelfRenderer') {
            const card = parseItem(ctx, section);
            topResult ??= card;
            // Under an artist the card lists that artist's songs without naming the artist again;
            // under anything else it lists further results in the label-free layout.
            const isArtist = card?.kind === 'artist';
            collect(renderer.contents, isArtist ? { labelled: true, artists: [{ id: card.id, name: card.name }] } : { labelled: false });
        } else if (name === 'itemSectionRenderer') {
            collect(renderer.contents, { labelled: true });
        } else {
            collect([section], { labelled: true });
        }
    }
    return {
        query,
        filter,
        topResult,
        items: topResult ? items.filter((item) => !sameItem(item, topResult)) : items,
        // Only a page that is one shelf can be continued as a whole.
        continuation: shelves.length === 1 && looseItems === 0 ? shelves[0].continuation : null,
    };
}

export function parseSearchContinuation(ctx, response) {
    const shelf = response?.continuationContents?.musicShelfContinuation;
    if (!isObject(shelf)) throw new CatalogError('PARSE', 'Search continuation has no results');
    return { items: parseItems(ctx, shelf.contents, { labelled: false }), continuation: continuationOf(shelf) };
}

/** Query completions, in the order the service ranks them. An empty input yields none. */
export function parseSuggestions(ctx, response) {
    const suggestions = [];
    for (const section of asArray(response?.contents)) {
        const [sectionName, sectionRenderer] = unwrap(section);
        if (sectionName !== 'searchSuggestionsSectionRenderer') {
            if (sectionName !== null) ctx.unknown(sectionName);
            continue;
        }
        for (const entry of asArray(sectionRenderer.contents)) {
            const [name, renderer] = unwrap(entry);
            if (name === SUGGESTION) {
                const query = renderer.navigationEndpoint?.searchEndpoint?.query;
                const text = typeof query === 'string' && query.trim() !== '' ? query.trim() : textOf(renderer.suggestion);
                if (text !== '' && !suggestions.includes(text)) suggestions.push(text);
            } else if (name !== null && !SUGGESTION_PREVIEWS.has(name)) {
                ctx.unknown(name);
            }
        }
    }
    return suggestions;
}
