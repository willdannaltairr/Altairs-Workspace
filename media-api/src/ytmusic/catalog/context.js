/**
 * Collects what went wrong while one response is parsed. Parsers never fail a page for a bad
 * item: they report a CatalogWarning here and move on.
 */
export class ParseContext {
    #onWarning;
    #reported = new Set();

    constructor(operation, onWarning = null) {
        this.operation = operation;
        this.#onWarning = onWarning;
    }

    warn(renderer, message) {
        if (!this.#onWarning) return;
        try {
            this.#onWarning({ operation: this.operation, renderer, message });
        } catch {
            // A faulty listener must not turn a warning into a failed page.
        }
    }

    /** Reports something the parsers do not know (a renderer, a page type), once per operation. */
    unknown(renderer, message = 'Unknown renderer skipped') {
        if (this.#reported.has(renderer)) return;
        this.#reported.add(renderer);
        this.warn(renderer, message);
    }

    /** Runs one item parser. A throw is reported and turned into `null`, so the page goes on. */
    guard(renderer, parse) {
        try {
            return parse();
        } catch (error) {
            this.warn(renderer, error?.message ?? String(error));
            return null;
        }
    }
}
