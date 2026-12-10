/**
 * Request shapes of the catalogue endpoints, as `{ endpoint, body, query }` for transport.js.
 * The transport adds the client context; nothing here touches the network.
 */

/**
 * `params` of the search filter chips, copied from a live response on 2026-11-16
 * (`chipCloudChipRenderer.navigationEndpoint.searchEndpoint.params` of a search for "daft punk").
 * They are opaque protobuf blobs: the leading part selects the filter, the rest lists result
 * sections in an order that differs from query to query but is accepted for any query.
 * `playlists` is the "Community playlists" chip; scripts/capture-fixtures.js prints the current chips.
 */
export const SEARCH_FILTER_PARAMS = Object.freeze({
    songs: 'EgWKAQIIAWoSEAUQCRADEAoQBBAOEBAQFRAR',
    videos: 'EgWKAQIQAWoSEAUQCRADEAoQBBAOEBAQFRAR',
    albums: 'EgWKAQIYAWoSEAUQCRADEAoQBBAOEBAQFRAR',
    artists: 'EgWKAQIgAWoSEAUQCRADEAoQBBAOEBAQFRAR',
    playlists: 'EgeKAQQoAEABahIQBRAJEAMQChAEEA4QEBAVEBE%3D',
});

const RADIO_PLAYLIST_PREFIX = 'RDAMVM';
/** Playlists are browsed as "VL" + playlist ID; the model's IDs never carry the prefix. */
export const PLAYLIST_BROWSE_PREFIX = 'VL';

// What the web player sends with every `next` call for an audio queue.
const QUEUE_FLAGS = {
    isAudioOnly: true,
    enablePersistentPlaylistPanel: true,
    tunerSettingValue: 'AUTOMIX_SETTING_NORMAL',
};

export function searchRequest(query, filter = null) {
    if (filter !== null && !Object.hasOwn(SEARCH_FILTER_PARAMS, filter)) {
        throw new RangeError(`Unknown search filter: ${filter}`);
    }
    return { endpoint: 'search', body: { query, params: filter === null ? undefined : SEARCH_FILTER_PARAMS[filter] } };
}

/** Search is the one endpoint that takes its continuation as query parameters. */
export function searchContinuationRequest(continuation) {
    return { endpoint: 'search', query: { continuation, ctoken: continuation } };
}

export function suggestionsRequest(input) {
    return { endpoint: 'music/get_search_suggestions', body: { input } };
}

export function browseRequest(browseId, params = null) {
    return { endpoint: 'browse', body: { browseId, params: params ?? undefined } };
}

export function browseContinuationRequest(continuation) {
    return { endpoint: 'browse', body: { continuation } };
}

export function playlistBrowseId(playlistId) {
    return playlistId.startsWith(PLAYLIST_BROWSE_PREFIX) ? playlistId : `${PLAYLIST_BROWSE_PREFIX}${playlistId}`;
}

/** The queue that plays after `videoId`: its automix radio unless a playlist is given. */
export function radioRequest(videoId, playlistId = null) {
    return {
        endpoint: 'next',
        body: { videoId, playlistId: playlistId ?? `${RADIO_PLAYLIST_PREFIX}${videoId}`, ...QUEUE_FLAGS },
    };
}

export function radioContinuationRequest(continuation) {
    return { endpoint: 'next', body: { continuation, ...QUEUE_FLAGS } };
}
