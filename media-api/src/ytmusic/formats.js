const MAX_XTAGS_LENGTH = 1024;

/** Video formats carry a width; everything else in `adaptiveFormats` is audio. */
export const isAudio = (format) => format.width == null;

/** YouTube sends several numeric fields as strings. */
export function normalizeFormat(format) {
    const number = (value) => (value == null || value === '' ? null : Number(value));
    return {
        ...format,
        itag: Number(format.itag ?? -1),
        mimeType: String(format.mimeType ?? ''),
        bitrate: Number(format.bitrate ?? 0),
        contentLength: number(format.contentLength),
        audioSampleRate: number(format.audioSampleRate),
        audioChannels: number(format.audioChannels),
        loudnessDb: number(format.loudnessDb),
    };
}

/**
 * Decodes base64url like Node's Buffer.from(text, 'base64url') does for valid input, with `atob`
 * because Buffer does not exist on Hermes. Missing padding is fine; a stray `=` and a lone
 * trailing character (too few bits for a byte) are dropped. Other invalid characters throw.
 */
export function decodeBase64Url(text) {
    let base64 = text.replaceAll('-', '+').replaceAll('_', '/').replace(/=+$/, '');
    if (base64.length % 4 === 1) base64 = base64.slice(0, -1);
    const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

class ProtoReader {
    #bytes;
    #position = 0;

    constructor(bytes) {
        this.#bytes = bytes;
    }

    get hasRemaining() {
        return this.#position < this.#bytes.length;
    }

    varint() {
        let result = 0n;
        for (let shift = 0n; shift < 64n; shift += 7n) {
            if (!this.hasRemaining) throw new Error('Truncated varint');
            const byte = this.#bytes[this.#position++];
            result |= BigInt(byte & 0x7f) << shift;
            if ((byte & 0x80) === 0) return Number(result);
        }
        throw new Error('Varint too long');
    }

    tag() {
        const value = this.varint();
        return { field: Math.floor(value / 8), wireType: value % 8 };
    }

    bytes() {
        const length = this.varint();
        if (this.#position + length > this.#bytes.length) throw new Error('Truncated field');
        const slice = this.#bytes.subarray(this.#position, this.#position + length);
        this.#position += length;
        return slice;
    }

    string() {
        return new TextDecoder().decode(this.bytes());
    }

    skip({ wireType }) {
        if (wireType === 0) this.varint();
        else if (wireType === 1) this.#position += 8;
        else if (wireType === 2) this.bytes();
        else if (wireType === 5) this.#position += 4;
        else throw new Error(`Unsupported wire type ${wireType}`);
    }
}

/** `xtags` is a base64url protobuf map of repeated {1: key, 2: value}; `acont=original` marks the original track. */
export function audioContent(format) {
    const encoded = format.xtags;
    if (!encoded || encoded.length > MAX_XTAGS_LENGTH) return null;
    try {
        const reader = new ProtoReader(decodeBase64Url(encoded));
        while (reader.hasRemaining) {
            const tag = reader.tag();
            if (tag.field !== 1 || tag.wireType !== 2) {
                reader.skip(tag);
                continue;
            }
            const entry = new ProtoReader(reader.bytes());
            let key = null;
            let value = null;
            while (entry.hasRemaining) {
                const entryTag = entry.tag();
                if (entryTag.field === 1 && entryTag.wireType === 2) key = entry.string();
                else if (entryTag.field === 2 && entryTag.wireType === 2) value = entry.string();
                else entry.skip(entryTag);
            }
            if (key === 'acont') return value;
        }
    } catch {
        return null;
    }
    return null;
}

// Multi-language uploads expose one format per dubbed track; a dub can outrank the original by bitrate.
function originalAudioTrack(formats) {
    const original = formats.filter((format) => audioContent(format) === 'original');
    if (original.length > 0) return original;
    const defaults = formats.filter((format) => format.audioTrack?.audioIsDefault === true);
    return defaults.length > 0 ? defaults : formats;
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const isWebm = (format) => format.mimeType.toLowerCase().includes('audio/webm');
const isMp4 = (format) => format.mimeType.toLowerCase().includes('audio/mp4');

function audioFormatScore(format) {
    let codecRank = 0;
    if (isWebm(format)) codecRank = 100;
    else if (isMp4(format)) codecRank = 50;
    let channelBonus = 25_000;
    if (format.audioChannels === 2) channelBonus = 50_000;
    else if (format.audioChannels === 1) channelBonus = 0;
    const sampleRate = clamp(format.audioSampleRate ?? 0, 0, 48_000);
    return codecRank * 1_000_000 + channelBonus + format.bitrate + Math.floor(sampleRate / 10);
}

const channelRank = (format) => (format.audioChannels === 2 ? 2 : format.audioChannels == null ? 1 : 0);
const containerRank = (format) => (isWebm(format) ? 2 : isMp4(format) ? 1 : 0);

function compareHigh(a, b) {
    return (
        a.bitrate - b.bitrate ||
        channelRank(a) - channelRank(b) ||
        clamp(a.audioSampleRate ?? 0, 0, 48_000) - clamp(b.audioSampleRate ?? 0, 0, 48_000) ||
        containerRank(a) - containerRank(b)
    );
}

/** First element with the greatest key; ties keep the earlier format, like Kotlin's `maxByOrNull`. */
function maxBy(items, key) {
    let best = null;
    for (const item of items) if (best === null || key(item) > key(best)) best = item;
    return best;
}

function minBy(items, key) {
    let best = null;
    for (const item of items) if (best === null || key(item) < key(best)) best = item;
    return best;
}

function maxWith(items, compare) {
    let best = null;
    for (const item of items) if (best === null || compare(item, best) > 0) best = item;
    return best;
}

/**
 * Picks one audio format. `quality`: `auto` (best WebM/Opus, else best overall), `low`
 * (smallest MP4), `high` (highest bitrate) or `mp4` (best MP4 only).
 */
export function selectBestAudioFormat(formats, quality = 'auto', { requireUrl = true } = {}) {
    const candidates = originalAudioTrack(
        formats.filter(
            (format) =>
                isAudio(format) && format.mimeType.toLowerCase().startsWith('audio/') && (!requireUrl || Boolean(format.url)),
        ),
    );
    if (candidates.length === 0) return null;
    switch (quality) {
        case 'low':
            return minBy(candidates.filter(isMp4), (f) => f.bitrate) ?? minBy(candidates, (f) => f.bitrate);
        case 'high':
            return maxWith(candidates, compareHigh);
        case 'mp4':
            return maxBy(candidates.filter(isMp4), audioFormatScore);
        case 'auto':
            return maxBy(candidates.filter(isWebm), audioFormatScore) ?? maxBy(candidates, audioFormatScore);
        default:
            throw new RangeError(`Unknown audio quality: ${quality}`);
    }
}

export function codecsOf(mimeType) {
    return /codecs="([^"]+)"/.exec(mimeType)?.[1] ?? null;
}
