// Sumber musik: ytmusic-js (port Metrolist/InnerTubeX dari project soundly-dev
// milik pengguna, GPL-3.0 — lihat src/ytmusic/LICENSE.txt). Katalog YouTube Music
// anonim + ekstraksi audio tokenless; tanpa kunci dan tanpa dependency luar.
// Dari IP datacenter YouTube sering menjawab "unavailable" untuk player, jadi
// ekstraksi dicoba lewat beberapa klien lalu instance Invidious sebagai cadangan.

import { MusicCatalog, Session, StreamExtractor } from "./ytmusic/index.js";

export type MusicSearchItem = {
  id: string;
  title: string;
  artist: string;
  image: string | null;
  duration: number;
};

let session: Session | null = null;
let catalog: MusicCatalog | null = null;
let extractor: StreamExtractor | null = null;

function libs(): { catalog: MusicCatalog; extractor: StreamExtractor } {
  if (!session) {
    session = new Session({ locale: { hl: "id", gl: "ID" } });
    catalog = new MusicCatalog({ session });
    extractor = new StreamExtractor({ session });
  }
  return { catalog: catalog as MusicCatalog, extractor: extractor as StreamExtractor };
}

type RawTrack = {
  videoId?: unknown;
  title?: unknown;
  artists?: Array<{ name?: unknown }>;
  durationSeconds?: unknown;
  thumbnails?: Array<{ url?: unknown }>;
};

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}
function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

export async function searchMusic(query: string): Promise<MusicSearchItem[]> {
  const q = query.trim();
  if (!q) throw new Error("Parameter q wajib");
  const res = await libs().catalog.search(q, { filter: "songs" });
  const items = (Array.isArray(res.items) ? res.items : []) as unknown as RawTrack[];
  return items
    .map((item): MusicSearchItem | null => {
      const id = str(item.videoId);
      if (!id) return null;
      const thumbs = Array.isArray(item.thumbnails) ? item.thumbnails : [];
      const image = thumbs.length > 0 ? str(thumbs[thumbs.length - 1]?.url) || null : null;
      return {
        id,
        title: str(item.title) || "—",
        artist: (item.artists ?? []).map((a) => str(a.name)).filter(Boolean).join(", ") || "—",
        image,
        duration: num(item.durationSeconds),
      };
    })
    .filter((t): t is MusicSearchItem => t !== null);
}

