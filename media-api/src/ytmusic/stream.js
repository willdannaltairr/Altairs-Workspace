// The symbol util.inspect looks for. Node hands `inspect` to the method as its third argument.
const INSPECT_CUSTOM = Symbol.for('nodejs.util.inspect.custom');

/** A resolved, playable audio stream. Signed URLs are secrets: they never appear in logs or JSON. */
export class ExtractedStream {
    constructor(fields) {
        Object.assign(this, fields);
    }

    get isExpired() {
        return this.expiresAt !== null && Date.now() >= this.expiresAt;
    }

    get fileExtension() {
        if (this.mimeType === 'audio/webm') return 'webm';
        if (this.mimeType === 'audio/mp4') return 'm4a';
        return 'bin';
    }

    toJSON() {
        const { url, headers, ...rest } = this;
        return { ...rest, url: '[redacted]', headers: Object.keys(headers) };
    }

    [INSPECT_CUSTOM](depth, options, inspect) {
        const summary = inspect ? inspect(this.toJSON(), { depth: 2 }) : JSON.stringify(this.toJSON());
        return `ExtractedStream ${summary}`;
    }
}

export class StreamResolveError extends Error {
    /**
     * @param reason one of UNAVAILABLE, AGE_RESTRICTED, NO_PLAYABLE_STREAM, NETWORK
     * @param attempts per-client outcomes, useful to see why every client was rejected
     */
    constructor(reason, message, { attempts = [], cause } = {}) {
        super(message, { cause });
        this.name = 'StreamResolveError';
        this.reason = reason;
        this.attempts = attempts;
    }
}
