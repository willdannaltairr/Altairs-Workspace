// Katalog musik Audius (gratis, tanpa kunci): pencarian + trending.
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

type AudiusUser = { name?: unknown };
type AudiusRaw = {
  id?: unknown;
  title?: unknown;
  genre?: unknown;
  duration?: unknown;
  play_count?: unknown;
  is_streamable?: unknown;
  artwork?: { "150x150"?: unknown } | null;
  user?: AudiusUser | null;
  stream?: { url?: unknown } | null;
};

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}
function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

export async function searchMusicTracks(q: string): Promise<MusicTrack[]> {
  const query = q.trim();
  const url = query
    ? `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=altair-workspace&limit=24`
    : "https://api.audius.co/v1/tracks/trending?app_name=altair-workspace&limit=24";
  try {
    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return [];
    const payload = (await response.json().catch(() => null)) as { data?: AudiusRaw[] } | null;
    const rows = Array.isArray(payload?.data) ? payload.data : [];
    return rows
      .map((r): MusicTrack | null => {
        const id = str(r.id);
        const streamUrl = str(r.stream?.url);
        if (!id || !streamUrl || r.is_streamable === false) return null;
        const image = str(r.artwork?.["150x150"]);
        return {
          id,
          title: str(r.title) || "—",
          artist: str(r.user?.name) || "—",
          image: image || null,
          genre: str(r.genre) || null,
          duration: num(r.duration),
          plays: num(r.play_count),
          streamUrl,
        };
      })
      .filter((t): t is MusicTrack => t !== null);
  } catch {
    return [];
  }
}
