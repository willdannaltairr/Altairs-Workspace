import { CLIENTS, apiEndpoint, requestHeaders, toContext } from '../clients.js';
import { combineSignals, readTextBounded } from '../http.js';
import { CatalogError, httpError } from './errors.js';

const CLIENT = CLIENTS.WEB_REMIX;
const RESPONSE_MAX_BYTES = 8 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 15_000;
// A malformed or expired ID or continuation token is answered with 400; retrying cannot help.
const UNKNOWN_ID_STATUSES = new Set([400, 404]);

/**
 * POSTs one catalogue request as the anonymous WEB_REMIX client and returns the decoded JSON.
 * `request` comes from requests.js: `{ endpoint, body, query }`. Every failure surfaces as a
 * CatalogError; only the caller's own abort passes through untouched.
 */
export async function sendRequest({ fetch: fetchImpl, session, signal }, { endpoint, body = {}, query = {} }) {
    let text;
    try {
        const visitorData = await session.ensureVisitorData(signal);
        const url = new URL(apiEndpoint(CLIENT, endpoint));
        url.searchParams.set('prettyPrint', 'false');
        for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value);

        const response = await fetchImpl(url.toString(), {
            method: 'POST',
            headers: requestHeaders(CLIENT, session.locale, visitorData),
            body: JSON.stringify({ context: toContext(CLIENT, session.locale, visitorData), ...body }),
            redirect: 'error',
            signal: combineSignals(signal, REQUEST_TIMEOUT_MS),
        });
        if (!response.ok) {
            await response.body?.cancel();
            if (UNKNOWN_ID_STATUSES.has(response.status)) {
                throw new CatalogError('NOT_FOUND', `${endpoint} rejected the ID or token (HTTP ${response.status})`, {
                    status: response.status,
                });
            }
            throw httpError(endpoint, response);
        }
        text = await readTextBounded(response, RESPONSE_MAX_BYTES);
    } catch (error) {
        if (error instanceof CatalogError || signal?.aborted) throw error;
        throw new CatalogError('NETWORK', `Request to ${endpoint} failed: ${error.message}`, { cause: error });
    }
    try {
        return JSON.parse(text);
    } catch (cause) {
        throw new CatalogError('PARSE', `Response of ${endpoint} is not JSON`, { cause });
    }
}
