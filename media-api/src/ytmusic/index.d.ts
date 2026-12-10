/**
 * Public contract of ytmusic-js. The JavaScript in src/ must match these shapes exactly;
 * the Soundly app is built against this file.
 *
 * Conventions: absent values are `null`, never `undefined`; lists are never null.
 */

export type FetchLike = typeof fetch;

export interface Locale {
    /** Language tag, e.g. "en". */
    hl: string;
    /** Region code, e.g. "ID"; empty when the system locale has none. */
    gl: string;
}

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

/** Anonymous session shared by the stream extractor and the catalogue: locale plus a cached visitor ID. */
export class Session {
    constructor(options?: { fetch?: FetchLike; locale?: Locale; visitorData?: string | null });
    readonly locale: Locale;
    readonly visitorData: string | null;
    ensureVisitorData(signal?: AbortSignal): Promise<string | null>;
    invalidate(): void;
}

// ---------------------------------------------------------------------------
// Streams
// ---------------------------------------------------------------------------

export type AudioQuality = 'auto' | 'low' | 'high' | 'mp4';

export type StreamResolveReason = 'UNAVAILABLE' | 'AGE_RESTRICTED' | 'NO_PLAYABLE_STREAM' | 'NETWORK';

/** A resolved audio stream. `url` is a signed secret: it never appears in JSON or logs. */
export class ExtractedStream {
    readonly videoId: string;
    readonly url: string;
    readonly headers: Record<string, string>;
    readonly loudnessDb: number | null;
    /** Epoch milliseconds. */
    readonly expiresAt: number | null;
    readonly contentLength: number | null;
    readonly itag: number;
    /** "audio/webm" or "audio/mp4". */
    readonly mimeType: string;
    readonly codecs: string | null;
    readonly bitrate: number;
    readonly sampleRate: number | null;
    readonly durationSeconds: number | null;
    readonly title: string | null;
    readonly author: string | null;
    readonly clientName: string;
    readonly profileId: string;
    readonly requireBoundedRange: boolean;
    readonly rangeChunkSizeBytes: number;
    readonly isExpired: boolean;
    readonly fileExtension: 'webm' | 'm4a' | 'bin';
    toJSON(): Record<string, unknown>;
}

export class StreamResolveError extends Error {
    constructor(
        reason: StreamResolveReason,
        message: string,
        options?: { attempts?: Array<{ client: string; outcome: string }>; cause?: unknown },
    );
    readonly reason: StreamResolveReason;
    readonly attempts: Array<{ client: string; outcome: string }>;
}

export interface TokenProvider {
    getPoToken(request: { videoId: string; visitorData: string | null; client: string }): Promise<string | null>;
}

export interface Cipher {
    transformN(url: string, context: { playerUrl: string | null }): Promise<string | null>;
    deobfuscateSignatureCipher(cipher: string, context: { playerUrl: string | null }): Promise<string | null>;
}

export class StreamExtractor {
    constructor(options?: {
        fetch?: FetchLike;
        locale?: Locale;
        /** Share one session with MusicCatalog so both reuse the same visitor ID. */
        session?: Session;
        tokenProvider?: TokenProvider | null;
        cipher?: Cipher | null;
        clients?: string[];
    });
    extract(
        videoId: string,
        options?: { audioQuality?: AudioQuality; clients?: string[]; signal?: AbortSignal },
    ): Promise<ExtractedStream>;
}

/** A media request the server refused or answered with the wrong range. 403 means: resolve the stream again. */
export class MediaHttpError extends Error {
    constructor(message: string, status?: number | null);
    readonly status: number | null;
}

/**
 * Yields the audio bytes from byte `start` using bounded Range requests.
 * Absent on react-native (the "react-native" export condition): it needs Node streams.
 */
export function streamAudio(
    stream: ExtractedStream,
    options?: { fetch?: FetchLike; start?: number; signal?: AbortSignal },
): AsyncGenerator<Buffer, void, void>;

/**
 * Downloads the whole track; writes `<path>.part` and renames on success. Resolves with the byte count.
 * Absent on react-native (the "react-native" export condition): it needs node:fs.
 */
export function downloadAudio(
    stream: ExtractedStream,
    path: string,
    options?: {
        fetch?: FetchLike;
        signal?: AbortSignal;
        onProgress?: (writtenBytes: number, totalBytes: number | null) => void;
    },
): Promise<number>;

export function contentLengthOf(
    fetchImpl: FetchLike,
    url: string,
    headers: Record<string, string>,
    signal?: AbortSignal,
): Promise<number | null>;

export function staticTokenProvider(token: string): TokenProvider;

/** Accepts a bare video ID or a youtube.com / music.youtube.com / youtu.be URL. Throws TypeError otherwise. */
export function parseVideoId(input: string): string;

export const CLIENTS: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
export const TOKENLESS_ORDER: readonly string[];
export const WEB_ORDER: readonly string[];

// ---------------------------------------------------------------------------
// Catalogue model
// ---------------------------------------------------------------------------

export interface Thumbnail {
    url: string;
    width: number;
    height: number;
}

export interface ArtistRef {
    /** Channel ID (UC...) when the name links to an artist page, otherwise null. */
    id: string | null;
    name: string;
}

export interface AlbumRef {
    /** Browse ID (MPREb_...). */
    id: string;
    name: string;
}

export interface Track {
    kind: 'track';
    videoId: string;
    title: string;
    artists: ArtistRef[];
    album: AlbumRef | null;
    durationSeconds: number | null;
    /** Smallest first. Square for songs, 16:9 for videos. */
    thumbnails: Thumbnail[];
    isExplicit: boolean;
    /** True for music videos and other non-album uploads. */
    isVideo: boolean;
}

export interface AlbumSummary {
    kind: 'album';
    /** Browse ID (MPREb_...). */
    id: string;
    title: string;
    artists: ArtistRef[];
    year: number | null;
    albumType: 'album' | 'single' | 'ep' | null;
    thumbnails: Thumbnail[];
    isExplicit: boolean;
}

export interface ArtistSummary {
    kind: 'artist';
    /** Channel ID (UC...). */
    id: string;
    name: string;
    thumbnails: Thumbnail[];
    /** Secondary line as the service gives it, e.g. an audience figure. */
    subtitle: string | null;
}

export interface PlaylistSummary {
    kind: 'playlist';
    /** Playlist ID without the "VL" browse prefix. */
    id: string;
    title: string;
    author: string | null;
    trackCount: number | null;
    thumbnails: Thumbnail[];
}

export type CatalogItem = Track | AlbumSummary | ArtistSummary | PlaylistSummary;

/** Where a shelf's "more" link leads; pass it to MusicCatalog.shelfMore. */
export interface ShelfMore {
    browseId: string;
    params: string | null;
}

export interface Shelf {
    /** Stable within one page; derived from position and title. */
    id: string;
    title: string;
    /** How the service presents the shelf: list rows or cover cards. */
    layout: 'tracks' | 'cards';
    items: CatalogItem[];
    more: ShelfMore | null;
}

export interface Page<T> {
    items: T[];
    continuation: string | null;
}

export type SearchFilter = 'songs' | 'videos' | 'albums' | 'artists' | 'playlists';

export interface SearchResults {
    query: string;
    filter: SearchFilter | null;
    topResult: CatalogItem | null;
    /** Ranked. Mixed kinds when `filter` is null; `topResult` is not repeated here. */
    items: CatalogItem[];
    continuation: string | null;
}

export interface Album extends AlbumSummary {
    description: string | null;
    tracks: Track[];
    /** "Other versions", "Releases for you" and similar. */
    shelves: Shelf[];
}

export interface Artist extends ArtistSummary {
    description: string | null;
    topTracks: Track[];
    /** Albums, Singles & EPs, Videos, Featured on, Fans might also like, ... in service order. */
    shelves: Shelf[];
}

export interface Playlist extends PlaylistSummary {
    description: string | null;
    tracks: Track[];
    continuation: string | null;
}

export interface RadioQueue {
    /** Starts with the seed track itself. */
    tracks: Track[];
    continuation: string | null;
    /** Browse ID for MusicCatalog.lyrics, when the track has lyrics. */
    lyricsId: string | null;
    /** Browse ID for MusicCatalog.related. */
    relatedId: string | null;
}

// ---------------------------------------------------------------------------
// Lyrics
// ---------------------------------------------------------------------------

export interface LyricWord {
    startMs: number;
    text: string;
}

export interface LyricLine {
    startMs: number;
    text: string;
    /** Per-word timing when the source has it; the words joined by spaces equal `text`. */
    words: LyricWord[] | null;
}

export type Lyrics =
    | { kind: 'synced'; timing: 'word' | 'line'; lines: LyricLine[]; source: string }
    | { kind: 'plain'; text: string; source: string | null }
    | { kind: 'none' };

export interface LyricsQuery {
    title: string;
    artist: string;
    album?: string | null;
    durationSeconds?: number | null;
    /**
     * Asks `fetchSyncedLyrics` to tell "the source calls the track instrumental" from "not found":
     * where it would answer `{ kind: 'none' }` it answers `{ kind: 'instrumental' }` then.
     */
    reportInstrumental?: boolean;
}

/** The source lists the track and calls it instrumental. Only answered to a query with `reportInstrumental`. */
export interface InstrumentalLyrics {
    kind: 'instrumental';
    source: string;
}

/**
 * Looks up lyrics on LRCLIB. Resolves with synced lyrics when available, plain lyrics when only
 * those exist, and `{ kind: 'none' }` when nothing matches (a record the source calls
 * instrumental is "none" too, unless the query has `reportInstrumental`). Never throws for "not found".
 */
export function fetchSyncedLyrics(
    query: LyricsQuery & { reportInstrumental?: false },
    options?: { fetch?: FetchLike; userAgent?: string; signal?: AbortSignal },
): Promise<Lyrics>;
export function fetchSyncedLyrics(
    query: LyricsQuery,
    options?: { fetch?: FetchLike; userAgent?: string; signal?: AbortSignal },
): Promise<Lyrics | InstrumentalLyrics>;

/** Parses LRC and enhanced LRC (`<mm:ss.xx>` word stamps). Lines come back sorted by time. */
export function parseLrc(text: string): { timing: 'word' | 'line'; lines: LyricLine[] };

// ---------------------------------------------------------------------------
// Catalogue client
// ---------------------------------------------------------------------------

export interface CatalogWarning {
    operation: string;
    /** Name of the renderer that could not be parsed, when known. */
    renderer: string | null;
    message: string;
}

export type CatalogErrorCode = 'NETWORK' | 'PARSE' | 'NOT_FOUND' | 'RATE_LIMITED';

export class CatalogError extends Error {
    constructor(
        code: CatalogErrorCode,
        message: string,
        options?: { status?: number | null; retryAfterSeconds?: number | null; cause?: unknown },
    );
    readonly code: CatalogErrorCode;
    readonly status: number | null;
    /** The server's Retry-After value for RATE_LIMITED, when it sent one. */
    readonly retryAfterSeconds: number | null;
}

export interface RequestOptions {
    signal?: AbortSignal;
}

/**
 * Anonymous YouTube Music catalogue. One bad item never fails a page: it is skipped and reported
 * through `onWarning`. A CatalogError is thrown only when a response has nothing recognizable.
 */
export class MusicCatalog {
    constructor(options?: {
        fetch?: FetchLike;
        session?: Session;
        locale?: Locale;
        onWarning?: (warning: CatalogWarning) => void;
    });
    search(query: string, options?: RequestOptions & { filter?: SearchFilter | null }): Promise<SearchResults>;
    searchMore(continuation: string, options?: RequestOptions): Promise<Page<CatalogItem>>;
    suggestions(input: string, options?: RequestOptions): Promise<string[]>;
    home(options?: RequestOptions): Promise<Page<Shelf>>;
    homeMore(continuation: string, options?: RequestOptions): Promise<Page<Shelf>>;
    album(id: string, options?: RequestOptions): Promise<Album>;
    artist(id: string, options?: RequestOptions): Promise<Artist>;
    playlist(id: string, options?: RequestOptions): Promise<Playlist>;
    playlistMore(continuation: string, options?: RequestOptions): Promise<Page<Track>>;
    shelfMore(more: ShelfMore, options?: RequestOptions): Promise<Page<CatalogItem>>;
    shelfMoreNext(continuation: string, options?: RequestOptions): Promise<Page<CatalogItem>>;
    radio(videoId: string, options?: RequestOptions & { playlistId?: string | null }): Promise<RadioQueue>;
    radioMore(continuation: string, options?: RequestOptions): Promise<Page<Track>>;
    related(relatedId: string, options?: RequestOptions): Promise<Shelf[]>;
    /** Plain lyrics from YouTube Music, or `{ kind: 'none' }`. */
    lyrics(lyricsId: string, options?: RequestOptions): Promise<Lyrics>;
}

// ---------------------------------------------------------------------------
// Thumbnails
// ---------------------------------------------------------------------------

/**
 * Rewrites the size suffix of a Google image URL (googleusercontent.com, ggpht.com) to a square of
 * `size` pixels. Returns the input unchanged for hosts or URL shapes it does not recognize.
 */
export function resizeThumbnail(url: string, size: number): string;

/** The smallest thumbnail at least `size` pixels wide, or the largest one available. */
export function pickThumbnail(thumbnails: Thumbnail[], size: number): Thumbnail | null;
