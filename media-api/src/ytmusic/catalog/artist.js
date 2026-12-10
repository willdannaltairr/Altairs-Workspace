import { CatalogError } from './errors.js';
import { parseTracks } from './items.js';
import { asArray, isObject, proseOf, sectionsOf, textOf, thumbnailsOf } from './nav.js';
import { parseShelf } from './shelves.js';

// Artists have an immersive header; channels of ordinary users a visual one.
const HEADERS = ['musicImmersiveHeaderRenderer', 'musicVisualHeaderRenderer'];

function headerOf(response) {
    for (const name of HEADERS) {
        if (isObject(response?.header?.[name])) return response.header[name];
    }
    return null;
}

/**
 * An artist or channel page. The list shelf holds the top songs; every other shelf is kept in
 * service order. Releases shown without an artist are this artist's own.
 */
export function parseArtist(ctx, response, id) {
    if (!isObject(response?.contents)) throw new CatalogError('NOT_FOUND', 'No artist with this ID');
    const header = headerOf(response);
    const sections = asArray(sectionsOf(response).primary?.contents);
    if (!header && sections.length === 0) throw new CatalogError('PARSE', 'Artist response has no recognizable content');
    if (!header) ctx.warn(null, 'Artist header is missing');

    const name = textOf(header?.title);
    const itemOptions = name === '' ? {} : { artists: [{ id, name }] };
    const topIndex = sections.findIndex((section) => isObject(section?.musicShelfRenderer));
    const banner = thumbnailsOf(header?.thumbnail);
    const about = sections.map((section) => section?.musicDescriptionShelfRenderer).find(isObject);
    const subscribers = header?.subscriptionButton?.subscribeButtonRenderer?.longSubscriberCountText;
    return {
        kind: 'artist',
        id,
        name,
        thumbnails: banner.length > 0 ? banner : thumbnailsOf(header?.foregroundThumbnail),
        subtitle: textOf(header?.monthlyListenerCount) || textOf(subscribers) || null,
        description: proseOf(header?.description) ?? proseOf(about?.description),
        topTracks: topIndex < 0 ? [] : parseTracks(ctx, sections[topIndex].musicShelfRenderer.contents, itemOptions),
        shelves: sections
            .map((section, index) => (index === topIndex ? null : parseShelf(ctx, section, index, itemOptions)))
            .filter((shelf) => shelf !== null),
    };
}
