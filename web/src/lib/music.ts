// Musik dari media-api (ytmusic-js): katalog lagu lengkap, gratis.
// Dipakai hanya di server (halaman Library); resolusi URL stream dilakukan
// saat lagu diputar lewat /api/music/stream, bukan saat pencarian.
export type MusicTrack = {
  id: string;
  title: string;
  artist: string;
  image: string | null;
  genre: string | null;
  duration: number;
  plays: number;
  streamUrl: string;
};

type MusicSearchRow = {
  id?: unknown;
  title?: unknown;
  artist?: unknown;
  image?: unknown;
  duration?: unknown;
};

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}
function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

function mediaBase(): string | null {
  const base = process.env.MEDIA_API_URL?.replace(/\/$/, "");
  const token = process.env.MEDIA_API_TOKEN;
  if (!base || !token) return null;
  return base;
}

async function mediaFetch<T>(path: string): Promise<T | null> {
  const base = mediaBase();
  const token = process.env.MEDIA_API_TOKEN;
  if (!base || !token) return null;
  try {
    const response = await fetch(`${base}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });
    if (!response.ok) return null;
    return (await response.json().catch(() => null)) as T | null;
  } catch {
    return null;
  }
}

const DEFAULT_QUERY = "top 100 songs";
export async function searchMusicTracks(q: string): Promise<MusicTrack[]> {
  const query = q.trim() || DEFAULT_QUERY;
  const payload = await mediaFetch<{ results?: MusicSearchRow[] }>(
    `/music/search?q=${encodeURIComponent(query)}`,
  );
  const rows = Array.isArray(payload?.results) ? payload.results : [];
  const found = rows
    .map((r) => ({
      id: str(r.id),
      title: str(r.title) || "—",
      artist: str(r.artist) || "—",
      image: str(r.image) || null,
      duration: num(r.duration),
    }))
    .filter((r) => r.id);

  // URL stream tidak diambil di sini: resolusi stream per lagu dilakukan
  // saat lagu diputar (route /api/music/stream), supaya hasil pencarian
  // selalu tampil walau ekstraksi stream dari IP server sedang ditolak
  // untuk lagu tertentu.
  return found.map((r) => ({ ...r, genre: null, plays: 0, streamUrl: "" }));
}

export async function resolveMusicStream(
  id: string,
): Promise<{ url: string; mime: string } | null> {
  const payload = await mediaFetch<{ url?: unknown; mime?: unknown }>(
    `/music/stream/${encodeURIComponent(id)}`,
  );
  const url = str(payload?.url);
  if (!url) return null;
  return { url, mime: str(payload?.mime) || "audio/webm" };
}
