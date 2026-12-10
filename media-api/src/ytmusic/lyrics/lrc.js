const TIME = String.raw`(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?`;
const LINE_STAMP = new RegExp(String.raw`^\s*\[${TIME}\]`);
const WORD_STAMP = new RegExp(String.raw`<${TIME}>`, 'g');
const OFFSET_TAG = /^\s*\[offset:\s*([+-]?\d+)\s*\]\s*$/i;

/** Milliseconds of a matched stamp; the fraction may have one to three digits. */
function toMs([, minutes, seconds, fraction = '']) {
    return Number(minutes) * 60_000 + Number(seconds) * 1000 + Number(fraction.padEnd(3, '0'));
}

/**
 * Text and word timing of one line body. Enhanced LRC puts a `<mm:ss.xx>` stamp before each
 * word. Stamped pieces that are not separated by whitespace (syllable timing) are merged into
 * one word, so that the words joined by single spaces always equal the text.
 */
function readBody(body, lineStartMs) {
    const pieces = [];
    let pieceStartMs = lineStartMs;
    let cursor = 0;
    for (const stamp of body.matchAll(WORD_STAMP)) {
        pieces.push({ startMs: pieceStartMs, raw: body.slice(cursor, stamp.index) });
        pieceStartMs = toMs(stamp);
        cursor = stamp.index + stamp[0].length;
    }
    if (pieces.length === 0) return { text: body.trim(), words: null };
    pieces.push({ startMs: pieceStartMs, raw: body.slice(cursor) });

    const words = [];
    let attached = false;
    for (const { startMs, raw } of pieces) {
        const text = raw.trim().replace(/\s+/g, ' ');
        if (text !== '') {
            if (attached && !/^\s/.test(raw)) words.at(-1).text += text;
            else words.push({ startMs, text });
        }
        if (raw !== '') attached = text !== '' && !/\s$/.test(raw);
    }
    return { text: words.map((word) => word.text).join(' '), words: words.length > 0 ? words : null };
}

/**
 * Parses LRC and enhanced LRC. Handles several stamps on one line, the `[offset:±ms]` tag
 * (a positive offset makes the lyrics appear earlier) and per-word stamps. Lines without a
 * time stamp, such as `[ar:...]` tags, are dropped. `timing` is 'word' when at least one line
 * carries word stamps; lines without them have `words: null`.
 */
export function parseLrc(text) {
    let offsetMs = 0;
    const lines = [];
    for (const rawLine of String(text ?? '').split(/\r\n|\r|\n/)) {
        const offset = OFFSET_TAG.exec(rawLine);
        if (offset) {
            offsetMs = Number(offset[1]);
            continue;
        }
        const starts = [];
        let body = rawLine;
        for (let stamp = LINE_STAMP.exec(body); stamp; stamp = LINE_STAMP.exec(body)) {
            starts.push(toMs(stamp));
            body = body.slice(stamp[0].length);
        }
        for (const startMs of starts) lines.push({ startMs, ...readBody(body, startMs) });
    }

    const shift = (ms) => Math.max(0, ms - offsetMs);
    const shifted = lines.map((line) => ({
        startMs: shift(line.startMs),
        text: line.text,
        words: line.words?.map((word) => ({ startMs: shift(word.startMs), text: word.text })) ?? null,
    }));
    shifted.sort((a, b) => a.startMs - b.startMs);
    return { timing: shifted.some((line) => line.words !== null) ? 'word' : 'line', lines: shifted };
}
