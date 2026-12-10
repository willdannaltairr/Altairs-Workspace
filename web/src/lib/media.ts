import { db } from "./db";
import { getTmdbInfo, searchTmdb } from "./tmdb";
import type { DailyResult } from "./daily-types";

export type MediaKind = "anime" | "manga" | "movie" | "tv";

export type SearchResultItem = { id: string; title: string; image: string | null; provider: string };
export type MediaInfo = {
  title: string;
  image: string | null;
  description: string | null;
  imdbId?: string | null;
  episodes: Array<{ id: string; title: string; number: number | null }>;
};
export type PlaySource = { url: string; quality: string; isM3U8: boolean };

export type MediaFetch<T> =
  | { configured: true; data: T }
  | { configured: false; error: string };

function mediaBase(): string | null {
  const base = process.env.MEDIA_API_URL?.replace(/\/$/, "");
  const token = process.env.MEDIA_API_TOKEN;
  if (!base || !token) return null;
  return base;
}

async function mediaFetch<T>(path: string): Promise<MediaFetch<T>> {
  const base = mediaBase();
  const token = process.env.MEDIA_API_TOKEN;
  if (!base || !token) return { configured: false, error: "media-api belum dikonfigurasi (MEDIA_API_URL/MEDIA_API_TOKEN)." };
  try {
    const response = await fetch(`${base}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });
    const data = (await response.json().catch(() => null)) as T & { error?: string };
    if (!response.ok) {
      return { configured: false, error: data?.error ?? `media-api menjawab ${response.status}` };
    }
    return { configured: true, data };
  } catch (error) {
    const timedOut =
      error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return {
      configured: false,
      error: timedOut
        ? "media-api tidak menjawab dalam waktu yang ditentukan. Coba lagi sebentar lagi."
        : error instanceof Error
          ? error.message
          : "media-api tidak terjangkau",
    };
  }
}

function absoluteProxyUrl(url: string): string {
  const base = mediaBase();
  if (!base) return url;
  return url.startsWith("http") ? url : `${base}${url.startsWith("/") ? "" : "/"}${url}`;
}

function str(v: unknown): string {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}

export async function searchMedia(kind: MediaKind, q: string, provider?: string): Promise<MediaFetch<SearchResultItem[]>> {
  // Film/serial/anime: hanya TMDB. Mengembalikan kegagalan dengan cepat dan
  // jelas; fallback ke provider Consumet terbukti mati dari IP server dan
  // hanya menghasilkan timeout 25 detik.
  if ((kind === "movie" || kind === "tv" || kind === "anime") && (!provider || provider === "tmdb")) {
    const tmdb = await searchTmdb(kind === "movie" ? "movie" : "tv", q);
    if (tmdb) return tmdb;
    return { configured: false, error: "TMDB_API_KEY belum dikonfigurasi di server. Pencarian film/serial/anime membutuhkan TMDB." };
  }
  const providerParam = provider ? `&provider=${encodeURIComponent(provider)}` : "";
  const result = await mediaFetch<{ provider?: string; results?: Array<Record<string, unknown>> }>(
    `/search/${kind}?q=${encodeURIComponent(q)}${providerParam}`,
  );
  if (!result.configured) return result;
  const prov = result.data.provider ?? provider ?? kind;
  return {
    configured: true,
    data: (result.data.results ?? []).map((r) => ({
      id: str(r.id),
      title: str(r.title) || str(r.name) || "—",
      image: typeof r.image === "string" ? r.image : null,
      provider: prov,
    })).filter((r) => r.id),
  };
}

export async function getMediaInfo(
  kind: MediaKind,
  id: string,
  provider?: string,
  type?: string,
): Promise<MediaFetch<MediaInfo>> {
  if (provider === "tmdb" && (kind === "movie" || kind === "tv" || kind === "anime")) {
    const tmdb = await getTmdbInfo(kind === "movie" ? "movie" : "tv", id);
    if (tmdb) return tmdb;
    return { configured: false, error: "Detail TMDB tidak ditemukan atau TMDB_API_KEY belum dikonfigurasi." };
  }
  const params = new URLSearchParams();
  if (provider) params.set("provider", provider);
  if (type) params.set("type", type);
  const qs = params.toString() ? `?${params}` : "";
  const result = await mediaFetch<Record<string, unknown>>(`/info/${kind}/${encodeURIComponent(id)}${qs}`);
  if (!result.configured) return result;
  const d = result.data;
  const rawItems = (Array.isArray(d.episodes) ? d.episodes : Array.isArray(d.chapters) ? d.chapters : []) as Array<Record<string, unknown>>;
  return {
    configured: true,
    data: {
      title: str(d.title) || str(d.name) || id,
      image: typeof d.image === "string" ? d.image : typeof d.cover === "string" ? d.cover : null,
      description: typeof d.description === "string" ? d.description : null,
      episodes: rawItems.map((e, i) => ({
        id: str(e.id),
        title: str(e.title) || `Ep ${i + 1}`,
        number: typeof e.number === "number" ? e.number : typeof e.chapter === "string" || typeof e.chapter === "number" ? Number(e.chapter) || null : i + 1,
      })).filter((e) => e.id),
    },
  };
}

export async function getMediaSources(
  kind: Exclude<MediaKind, "manga">,
  episodeId: string,
  opts: { provider?: string; mediaId?: string } = {},
): Promise<MediaFetch<{ sources: PlaySource[]; subtitles: Array<Record<string, unknown>> }>> {
  const params = new URLSearchParams();
  if (opts.provider) params.set("provider", opts.provider);
  if (opts.mediaId) params.set("media", opts.mediaId);
  if (opts.provider) params.set("provider", opts.provider);
  const qs = params.toString() ? `?${params}` : "";
  const result = await mediaFetch<{ sources?: Array<Record<string, unknown>>; subtitles?: Array<Record<string, unknown>> }>(
    `/sources/${kind}/${encodeURIComponent(episodeId)}${qs}`,
  );
  if (!result.configured) return result;
  return {
    configured: true,
    data: {
      sources: (result.data.sources ?? []).map((s) => ({
        url: absoluteProxyUrl(str(s.url)),
        quality: str(s.quality ?? "auto"),
        isM3U8: Boolean(s.isM3U8),
      })).filter((s) => s.url),
      subtitles: result.data.subtitles ?? [],
    },
  };
}

export async function getMangaPages(chapterId: string, provider?: string): Promise<MediaFetch<string[]>> {
  const qs = provider ? `?provider=${encodeURIComponent(provider)}` : "";
  const result = await mediaFetch<{ pages?: Array<{ page?: number; url?: string }> }>(
    `/pages/manga/${encodeURIComponent(chapterId)}${qs}`,
  );
  if (!result.configured) return result;
  return {
    configured: true,
    data: (result.data.pages ?? []).map((p) => absoluteProxyUrl(p.url ?? "")).filter(Boolean),
  };
}

export type ShelfItem = {
  id: string;
  title: string;
  type: string;
  provider: string;
  providerId: string;
  status: string;
  rating: number | null;
  percent: number | null;
  currentUnit: number | null;
  coverUrl: string | null;
  externalUrl: string | null;
};

export async function getShelf(): Promise<DailyResult<ShelfItem[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<
      Array<{
        id: string; title: string; type: string; provider: string; provider_id: string; status: string;
        rating: number | null; percent: number | null; current_unit: number | null; cover_url: string | null; external_url: string | null;
      }>
    >`
      select m.id::text as id, m.title, m.type::text as type, m.provider, m.provider_id,
             m.status::text as status, m.rating,
             (select percent from media_progress p where p.media_item_id = m.id order by date desc, created_at desc limit 1) as percent,
             m.current_unit, m.cover_url, m.external_url
      from media_items m
      order by m.status = 'in_progress' desc, m.created_at desc
      limit 60
    `;
    return {
      state: "ready",
      data: rows.map((r) => ({
        id: r.id, title: r.title, type: r.type, provider: r.provider, providerId: r.provider_id,
        status: r.status, rating: r.rating, percent: r.percent == null ? null : Number(r.percent),
        currentUnit: r.current_unit == null ? null : Number(r.current_unit),
        coverUrl: r.cover_url, externalUrl: r.external_url,
      })),
    };
  } catch (error) {
    return { state: "error", message: error instanceof Error ? error.message : String(error) };
  }
}

export function mediaKindToDbType(kind: MediaKind | "book" | "music"): string {
  return kind;
}
