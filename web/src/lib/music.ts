// Musik dari media-api (instance Invidious): katalog lagu lengkap, gratis.
// Dipakai hanya di server (halaman Library); URL stream per lagu dikirim ke klien
// untuk dimainkan langsung oleh elemen <audio>.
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
const STREAM_ENRICH_LIMIT = 12;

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

  // URL stream diambil per lagu dari media-api; hanya sebagian pertama yang
  // diperkaya agar halaman tidak menunggu terlalu lama.
  const enriched = await Promise.all(
    found.slice(0, STREAM_ENRICH_LIMIT).map(async (r): Promise<MusicTrack | null> => {
      const stream = await mediaFetch<{ url?: unknown }>(`/music/stream/${encodeURIComponent(r.id)}`);
      const streamUrl = str(stream?.url);
      if (!streamUrl) return null;
      return { ...r, genre: null, plays: 0, streamUrl };
    }),
  );
  return enriched.filter((t): t is MusicTrack => t !== null);
}
