import { CatalogError } from './errors.js';
import { isObject } from './nav.js';
import { parseShelves } from './shelves.js';

/**
 * The "Related" tab of a track: shelves of similar songs, playlists, artists and releases.
 * A track without related content answers with a message instead of sections.
 */
export function parseRelated(ctx, response) {
    const contents = response?.contents;
    if (!isObject(contents)) throw new CatalogError('NOT_FOUND', 'No related content for this ID');
    if (isObject(contents.messageRenderer)) return [];
    if (!isObject(contents.sectionListRenderer)) throw new CatalogError('PARSE', 'Related response has no section list');
    return parseShelves(ctx, contents.sectionListRenderer.contents);
}
