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

// Cadangan: instance Invidious mengambil format audio lewat /api/v1/videos.
const INV_DEFAULT = ["https://yt.chocolatemoo53.com"];
let invCache: { at: number; instances: string[] } | null = null;

async function invInstances(): Promise<string[]> {
  const now = Date.now();
  if (invCache && now - invCache.at < 15 * 60 * 1000) return invCache.instances;
  const configured = (process.env.INVIDIOUS_INSTANCES ?? "")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);
  const preferred = configured.length > 0 ? configured : INV_DEFAULT;
  const discovered: string[] = [];
  try {
    const res = await fetch("https://api.invidious.io/instances.json", {
      signal: AbortSignal.timeout(8_000),
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const raw = (await res.json()) as unknown;
      if (Array.isArray(raw)) {
        for (const entry of raw) {
          const info = Array.isArray(entry) ? (entry[1] as Record<string, unknown> | undefined) : undefined;
          const uri = str(info?.uri).replace(/\/$/, "");
          if (info?.api === true && uri.startsWith("https://") && !discovered.includes(uri)) discovered.push(uri);
          if (discovered.length >= 12) break;
        }
      }
    }
  } catch {
    // Discovery gagal tidak fatal: instance bawaan tetap dicoba.
  }
  const merged = [...preferred, ...discovered.filter((d) => !preferred.includes(d))];
  invCache = { at: now, instances: merged };
  return merged;
}

async function invidiousAudio(videoId: string): Promise<{ url: string; mime: string } | null> {
  for (const base of (await invInstances()).slice(0, 10)) {
    try {
      const res = await fetch(`${base}/api/v1/videos/${encodeURIComponent(videoId)}`, {
        signal: AbortSignal.timeout(12_000),
        headers: { Accept: "application/json", "User-Agent": "altair-workspace-media-api" },
      });
      if (!res.ok) continue;
      const raw = (await res.json().catch(() => null)) as {
        adaptiveFormats?: Array<{ type?: unknown; url?: unknown; bitrate?: unknown }>;
      } | null;
      const formats = (raw?.adaptiveFormats ?? []).filter(
        (f) => str(f.type).startsWith("audio") && str(f.url),
      );
      if (formats.length === 0) continue;
      formats.sort((a, b) => num(b.bitrate) - num(a.bitrate));
      const best = formats[0];
      if (best) return { url: str(best.url), mime: str(best.type) };
    } catch {
      continue;
    }
  }
  return null;
}

export async function getMusicAudio(videoId: string): Promise<{ url: string; mime: string }> {
  const sessionRef = session ?? libs().catalog;
  void sessionRef;
  const errors: string[] = [];

  try {
    const stream = await libs().extractor.extract(videoId, { audioQuality: "auto" });
    return { url: stream.url, mime: stream.mimeType };
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error));
  }

  try {
    const alt = new StreamExtractor({
      session: session as Session,
      clients: ["ANDROID_VR_1_61_48", "ANDROID_VR_1_43_32", "VISIONOS_0_1"],
    });
    const stream = await alt.extract(videoId, { audioQuality: "auto" });
    return { url: stream.url, mime: stream.mimeType };
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error));
  }

  const fallback = await invidiousAudio(videoId);
  if (fallback) return fallback;

  throw new Error(errors[0] ?? "Stream musik tidak tersedia");
}
