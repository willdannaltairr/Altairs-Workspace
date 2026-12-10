// Metadata film/serial dari TMDB (kunci dari project FreeNetflix milik pengguna).
// Pemutarannya lewat embed nextgencloudfabric (iframe di halaman item), jadi di
// sini hanya pencarian + detail + imdb_id yang dibutuhkan untuk URL embed.
import type { MediaFetch, MediaInfo, SearchResultItem } from "./media";

function tmdbKey(): string | null {
  const key = process.env.TMDB_API_KEY?.trim();
  return key ? key : null;
}

async function tmdbGet(path: string): Promise<Record<string, unknown> | null> {
  const key = tmdbKey();
  if (!key) return null;
  const sep = path.includes("?") ? "&" : "?";
  try {
    const res = await fetch(`https://api.themoviedb.org/3${path}${sep}api_key=${encodeURIComponent(key)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    return (await res.json().catch(() => null)) as Record<string, unknown> | null;
  } catch {
    return null;
  }
}

function str(v: unknown): string {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}
function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}
function poster(v: unknown): string | null {
  const p = str(v);
  return p ? `https://image.tmdb.org/t/p/w500${p}` : null;
}

export async function searchTmdb(kind: "movie" | "tv", q: string): Promise<MediaFetch<SearchResultItem[]> | null> {
  if (!tmdbKey()) return null;
  const data = await tmdbGet(`/search/${kind}?query=${encodeURIComponent(q)}&include_adult=false&page=1&language=en-US`);
  if (!data) return null;
  const rows = Array.isArray(data.results) ? (data.results as Array<Record<string, unknown>>) : [];
  return {
    configured: true,
    data: rows
      .map((r) => ({
        id: str(r.id),
        title: str(r.title) || str(r.name) || "—",
        image: poster(r.poster_path),
        provider: "tmdb",
      }))
      .filter((r) => r.id),
  };
}

