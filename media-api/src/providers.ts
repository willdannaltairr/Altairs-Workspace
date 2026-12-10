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
  // Urutan di sini adalah urutan fallback pencarian: yang paling cepat/gagal
  // terakhir ditaruh belakangan agar pencarian tidak menunggu timeout panjang.
  anime: {
    animekai: { name: "animekai", kind: "anime", make: () => new ANIME.AnimeKai() },
    animepahe: { name: "animepahe", kind: "anime", make: () => new ANIME.AnimePahe() },
    kickassanime: { name: "kickassanime", kind: "anime", make: () => new ANIME.KickAssAnime() },
    animesaturn: { name: "animesaturn", kind: "anime", make: () => new ANIME.AnimeSaturn() },
    animeunity: { name: "animeunity", kind: "anime", make: () => new ANIME.AnimeUnity() },
    hianime: { name: "hianime", kind: "anime", make: () => new ANIME.Hianime() },
  },
  manga: {
    // WeebCentral terbukti satu-satunya rantai penuh (search->info->pages->gambar
    // lewat proxy) yang berhasil dari IP produksi. ComicK/MangaPill halamannya
    // ada tapi CDN gambarnya menjawab 403, MangaDex mengembalikan 0 halaman.
    weebcentral: { name: "weebcentral", kind: "manga", make: () => new MANGA.WeebCentral() },
    mangahere: { name: "mangahere", kind: "manga", make: () => new MANGA.MangaHere() },
    comick: { name: "comick", kind: "manga", make: () => new MANGA.ComicK() },
    mangapill: { name: "mangapill", kind: "manga", make: () => new MANGA.MangaPill() },
    mangadex: { name: "mangadex", kind: "manga", make: () => new MANGA.MangaDex() },
    asurascans: { name: "asurascans", kind: "manga", make: () => new MANGA.AsuraScans() },
  },
  movie: {
    sflix: { name: "sflix", kind: "movie", make: () => new MOVIES.SFlix() },
    goku: { name: "goku", kind: "movie", make: () => new MOVIES.Goku() },
    flixhq: { name: "flixhq", kind: "movie", make: () => new MOVIES.FlixHQ() },
    himovies: { name: "himovies", kind: "movie", make: () => new MOVIES.HiMovies() },
  },
  tv: {
    sflix: { name: "sflix", kind: "tv", make: () => new MOVIES.SFlix() },
    goku: { name: "goku", kind: "tv", make: () => new MOVIES.Goku() },
    flixhq: { name: "flixhq", kind: "tv", make: () => new MOVIES.FlixHQ() },
    himovies: { name: "himovies", kind: "tv", make: () => new MOVIES.HiMovies() },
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

/**
 * Rantai fallback pencarian: bila provider diminta eksplisit, hanya itu;
 * bila tidak, semua provider jenis itu dalam urutan registry.
 */
export function providerChain(kind: MediaKind, requested?: string): ProviderEntry[] {
  const available = REGISTRY[kind];
  if (requested && available[requested]) return [available[requested]];
  return Object.values(available);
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
