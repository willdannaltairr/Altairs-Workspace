/**
 * The only error the catalogue and the lyrics client throw on their own.
 * `code` is one of NETWORK, PARSE, NOT_FOUND, RATE_LIMITED; `status` is the HTTP status when there was one.
 */
export class CatalogError extends Error {
    constructor(code, message, { status = null, retryAfterSeconds = null, cause } = {}) {
        super(message, { cause });
        this.name = 'CatalogError';
        this.code = code;
        this.status = status;
        /** Delay the server asked for (`Retry-After`), when it sent one with a RATE_LIMITED answer. */
        this.retryAfterSeconds = retryAfterSeconds;
    }
}

/** `Retry-After` as whole seconds; it is either a delay or an HTTP date. */
export function retryAfterSeconds(headers, now = Date.now()) {
    const value = headers.get('retry-after')?.trim();
    if (!value) return null;
    if (/^\d+$/.test(value)) return Number(value);
    const date = Date.parse(value);
    return Number.isNaN(date) ? null : Math.max(0, Math.ceil((date - now) / 1000));
}

/** The error for a non-2xx answer: RATE_LIMITED for HTTP 429 (with the delay the server asked for), else NETWORK. */
export function httpError(operation, response) {
    const { status } = response;
    if (status === 429) {
        return new CatalogError('RATE_LIMITED', `${operation} was rate limited (HTTP 429)`, {
            status,
            retryAfterSeconds: retryAfterSeconds(response.headers),
        });
    }
    return new CatalogError('NETWORK', `${operation} failed with HTTP ${status}`, { status });
}
