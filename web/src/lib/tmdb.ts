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
  const url = `https://api.themoviedb.org/3${path}${sep}api_key=${encodeURIComponent(key)}`;
  // Dua percobaan: timeout sesaat di jaringan server tidak boleh langsung
  // menggagalkan pencarian. Status HTTP dan pesan error dicatat (tanpa kunci)
  // supaya kegagalan produksi bisa didiagnosis dari log Vercel.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        console.error(`TMDB menjawab ${res.status} untuk ${path.split("?")[0]} (percobaan ${attempt + 1})`);
        continue;
      }
      return (await res.json().catch(() => null)) as Record<string, unknown> | null;
    } catch (error) {
      console.error(
        `TMDB gagal ${path.split("?")[0]} (percobaan ${attempt + 1}):`,
        error instanceof Error ? error.message : String(error),
      );
    }
  }
  return null;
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
  // Kunci terkonfigurasi tapi TMDB gagal: laporkan jelas, jangan jatuh ke
  // provider Consumet yang mati (pesan errornya menyesatkan dan lama).
  if (!data) return { configured: false, error: "TMDB tidak menjawab. Periksa TMDB_API_KEY di environment production." };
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

function imdbIdOf(details: Record<string, unknown>): string | null {
  const direct = str(details.imdb_id);
  if (/^tt\d+$/.test(direct)) return direct;
  const ext = details.external_ids as Record<string, unknown> | undefined;
  const fromExt = str(ext?.imdb_id);
  return /^tt\d+$/.test(fromExt) ? fromExt : null;
}

export async function getTmdbInfo(kind: "movie" | "tv", id: string): Promise<MediaFetch<MediaInfo> | null> {
  if (!tmdbKey()) return null;
  const details = await tmdbGet(`/${kind}/${encodeURIComponent(id)}?language=en-US&append_to_response=external_ids`);
  if (!details) return null;
  const title = str(details.title) || str(details.name) || id;
  const image = poster(details.poster_path);
  const description = str(details.overview) || null;
  const imdbId = imdbIdOf(details);

  if (kind === "movie") {
    return {
      configured: true,
      data: { title, image, description, imdbId, episodes: [{ id: "1", title, number: 1 }] },
    };
  }

  const seasons = (Array.isArray(details.seasons) ? (details.seasons as Array<Record<string, unknown>>) : [])
    .map((s) => num(s.season_number))
    .filter((n) => n >= 1)
    .slice(0, 30);
  const seasonDetails = await Promise.all(
    seasons.map((n) => tmdbGet(`/tv/${encodeURIComponent(id)}/season/${n}?language=en-US`)),
  );
  const episodes: MediaInfo["episodes"] = [];
  seasonDetails.forEach((season, idx) => {
    const seasonNumber = seasons[idx] ?? 0;
    const rows = (Array.isArray(season?.episodes) ? season.episodes : []) as Array<Record<string, unknown>>;
    for (const ep of rows) {
      const number = num(ep.episode_number);
      if (!number) continue;
      const name = str(ep.name);
      episodes.push({
        id: `${seasonNumber}:${number}`,
        title: name ? `S${seasonNumber} E${number} — ${name}` : `S${seasonNumber} E${number}`,
        number,
      });
    }
  });
  return { configured: true, data: { title, image, description, imdbId, episodes } };
}
