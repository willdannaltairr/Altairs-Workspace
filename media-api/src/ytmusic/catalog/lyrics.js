import { CatalogError } from './errors.js';
import { asArray, isObject, textOf } from './nav.js';

/**
 * Plain lyrics from the "Lyrics" tab of a track. The service has no timing here; a track
 * without lyrics answers with a message, which becomes `{ kind: 'none' }`.
 */
export function parseLyricsPage(response) {
    const contents = response?.contents;
    if (!isObject(contents)) throw new CatalogError('NOT_FOUND', 'No lyrics page for this ID');
    if (isObject(contents.messageRenderer)) return { kind: 'none' };
    if (!isObject(contents.sectionListRenderer)) throw new CatalogError('PARSE', 'Lyrics response has no section list');

    for (const section of asArray(contents.sectionListRenderer.contents)) {
        const shelf = section?.musicDescriptionShelfRenderer;
        const text = textOf(shelf?.description).replace(/\r\n?/g, '\n');
        if (text !== '') return { kind: 'plain', text, source: textOf(shelf.footer) || null };
    }
    return { kind: 'none' };
}
