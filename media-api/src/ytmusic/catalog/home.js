import { CatalogError } from './errors.js';
import { continuationOf, isObject, sectionsOf } from './nav.js';
import { parseShelves } from './shelves.js';

/** The home feed: a continuable run of shelves. */
export function parseHome(ctx, response) {
    const sectionList = sectionsOf(response).primary;
    if (!sectionList) throw new CatalogError('PARSE', 'Home response has no section list');
    return { items: parseShelves(ctx, sectionList.contents), continuation: continuationOf(sectionList) };
}

export function parseHomeContinuation(ctx, response) {
    const sectionList = response?.continuationContents?.sectionListContinuation;
    if (!isObject(sectionList)) throw new CatalogError('PARSE', 'Home continuation has no section list');
    return { items: parseShelves(ctx, sectionList.contents), continuation: continuationOf(sectionList) };
}
