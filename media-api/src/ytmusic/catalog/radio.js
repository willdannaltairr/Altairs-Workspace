import { CatalogError } from './errors.js';
import { parseTracks } from './items.js';
import { PAGE_TYPE, asArray, browseEndpointOf, continuationOf, isObject } from './nav.js';

function tabsOf(response) {
    const tabs = response?.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer?.watchNextTabbedResultsRenderer?.tabs;
    return asArray(tabs)
        .map((tab) => tab?.tabRenderer)
        .filter(isObject);
}

/** Browse ID behind the tab of the given page type; the tab has no endpoint when there is nothing to show. */
function tabBrowseId(tabs, pageType) {
    for (const tab of tabs) {
        const browse = browseEndpointOf(tab.endpoint);
        if (browse?.pageType === pageType) return browse.id;
    }
    return null;
}

/**
 * The queue of a watch page. Tabs are told apart by the page type of their endpoint, not by
 * their title. A queue built from a playlist lists the whole playlist, so everything before the
 * seed track is dropped.
 */
export function parseRadio(ctx, response, seedVideoId) {
    const tabs = tabsOf(response);
    if (tabs.length === 0) throw new CatalogError('PARSE', 'Queue response has no tabs');
    const panel = tabs.map((tab) => tab.content?.musicQueueRenderer?.content?.playlistPanelRenderer).find(isObject);
    if (!panel) throw new CatalogError('NOT_FOUND', 'No queue for this video');

    const tracks = parseTracks(ctx, panel.contents);
    const seedIndex = tracks.findIndex((track) => track.videoId === seedVideoId);
    return {
        tracks: seedIndex > 0 ? tracks.slice(seedIndex) : tracks,
        continuation: continuationOf(panel),
        lyricsId: tabBrowseId(tabs, PAGE_TYPE.LYRICS),
        relatedId: tabBrowseId(tabs, PAGE_TYPE.RELATED),
    };
}

export function parseRadioContinuation(ctx, response) {
    const panel = response?.continuationContents?.playlistPanelContinuation;
    if (!isObject(panel)) throw new CatalogError('PARSE', 'Queue continuation has no tracks');
    return { items: parseTracks(ctx, panel.contents), continuation: continuationOf(panel) };
}
