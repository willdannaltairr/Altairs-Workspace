import { ANIME, MANGA, MOVIES } from "@consumet/extensions";

export type MediaKind = "anime" | "manga" | "movie" | "tv";

/** Bentuk minimal yang kita pakai dari hasil provider. */
export type SourceItem = {
  url: string;
  quality?: string | number;
  isM3U8?: boolean;
};

export type PlayableSources = {
  sources?: SourceItem[];
  subtitles?: Array<Record<string, unknown>>;
};

export type ChapterPage = {
  page: number;
  img: string;
  headerForImage?: { Referer?: string };
};

export type SearchPayload = {
  results?: unknown[];
  [key: string]: unknown;
};

export type InfoPayload = Record<string, unknown>;

/**
 * Kontrak struktural, bukan tipe internal Consumet.
 * Parser Consumet tidak diekspor dari root paket, dan menambatkan diri ke path
 * `dist/` akan patah pada setiap pembaruan. Yang penting di sini hanya metode
 * yang benar-benar dipanggil.
 */
export interface ProviderLike {
  search(query: string): Promise<unknown>;
}

export interface AnimeLike extends ProviderLike {
  fetchAnimeInfo(id: string): Promise<unknown>;
  fetchEpisodeSources(id: string): Promise<unknown>;
}

export interface MangaLike extends ProviderLike {
  fetchMangaInfo(id: string): Promise<unknown>;
  fetchChapterPages(id: string): Promise<unknown>;
}

export interface MovieLike extends ProviderLike {
  fetchMediaInfo(id: string, type?: string): Promise<unknown>;
  // Provider film (FlixHQ/HiMovies/SFlix) membutuhkan mediaId di argumen kedua.
  fetchEpisodeSources(id: string, mediaId: string): Promise<unknown>;
}

export type AnyProvider = AnimeLike | MangaLike | MovieLike;

type ProviderEntry = {
  name: string;
  kind: MediaKind;
  make: () => AnyProvider;
};

/**
 * Penyedia yang dipakai. Nama diambil dari @consumet/extensions 1.8.8.
 * Kalau satu penyedia mati, ganti di sini — UI tidak perlu tahu.
 */
const REGISTRY: Record<MediaKind, Record<string, ProviderEntry>> = {
  anime: {
    hianime: { name: "hianime", kind: "anime", make: () => new ANIME.Hianime() },
    animekai: { name: "animekai", kind: "anime", make: () => new ANIME.AnimeKai() },
    animepahe: { name: "animepahe", kind: "anime", make: () => new ANIME.AnimePahe() },
    kickassanime: { name: "kickassanime", kind: "anime", make: () => new ANIME.KickAssAnime() },
  },
  manga: {
    mangadex: { name: "mangadex", kind: "manga", make: () => new MANGA.MangaDex() },
    comick: { name: "comick", kind: "manga", make: () => new MANGA.ComicK() },
    asurascans: { name: "asurascans", kind: "manga", make: () => new MANGA.AsuraScans() },
    weebcentral: { name: "weebcentral", kind: "manga", make: () => new MANGA.WeebCentral() },
  },
  movie: {
    flixhq: { name: "flixhq", kind: "movie", make: () => new MOVIES.FlixHQ() },
    himovies: { name: "himovies", kind: "movie", make: () => new MOVIES.HiMovies() },
    sflix: { name: "sflix", kind: "movie", make: () => new MOVIES.SFlix() },
  },
  tv: {
    flixhq: { name: "flixhq", kind: "tv", make: () => new MOVIES.FlixHQ() },
    himovies: { name: "himovies", kind: "tv", make: () => new MOVIES.HiMovies() },
    sflix: { name: "sflix", kind: "tv", make: () => new MOVIES.SFlix() },
  },
};

const instances = new Map<string, AnyProvider>();

export function isKind(value: string): value is MediaKind {
  return value === "anime" || value === "manga" || value === "movie" || value === "tv";
}

export function providerNames(kind: MediaKind): string[] {
  return Object.keys(REGISTRY[kind]);
}

export function getProvider(kind: MediaKind, requested?: string): ProviderEntry {
  const available = REGISTRY[kind];
  const fallback = Object.keys(available)[0];
  const name = requested && available[requested] ? requested : (fallback ?? "");
  const entry = available[name];
  if (!entry) throw new Error(`Tidak ada penyedia untuk jenis ${kind}`);
  return entry;
}

export function getInstance(entry: ProviderEntry): AnyProvider {
  const key = `${entry.kind}:${entry.name}`;
  const existing = instances.get(key);
  if (existing) return existing;

  const created = entry.make();
  instances.set(key, created);
  return created;
}

export function registrySummary() {
  return Object.fromEntries(
    Object.entries(REGISTRY).map(([kind, providers]) => [kind, Object.keys(providers)]),
  );
}
