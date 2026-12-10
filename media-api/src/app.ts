import express, { type Request, type Response, type NextFunction } from "express";
import compression from "compression";
import { Readable } from "node:stream";
import { cached, cacheStats } from "./cache.js";
import { assertPublicUrl, looksLikePlaylist } from "./guard.js";
import {
  getInstance,
  getProvider,
  providerChain,
  isKind,
  registrySummary,
  type AnimeLike,
  type ChapterPage,
  type InfoPayload,
  type MangaLike,
  type MediaKind,
  type MovieLike,
  type PlayableSources,
  type SearchPayload,
} from "./providers.js";
import { checkBearer, signUrl, verifyToken } from "./sign.js";
import { getMusicAudio, searchMusic } from "./music.js";

const ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";

const app = express();
app.disable("x-powered-by");
app.use(compression());

// Browser memanggil service ini untuk pencarian dan URL proxy.
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", ORIGIN);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
});

function requireToken(req: Request, res: Response, next: NextFunction) {
  // Proxy memakai URL bertanda tangan; elemen <video> tidak bisa mengirim header.
  if (req.path === "/proxy") {
    next();
    return;
  }

  if (!checkBearer(req.headers.authorization)) {
    res.status(401).json({ error: "Token tidak valid" });
    return;
  }
  next();
}

app.get("/health", (_req, res) => {
  res.json({ ok: true, uptime: Math.round(process.uptime()), cache: cacheStats() });
});

app.get("/providers", requireToken, (_req, res) => {
  res.json(registrySummary());
});

function q(req: Request, key: string, fallback = ""): string {
  const value = req.query[key];
  return typeof value === "string" ? value : fallback;
}

function param(req: Request, key: string): string {
  const value = req.params[key];
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Kesalahan tidak dikenal";
}

app.get("/search/:kind", requireToken, async (req, res) => {
  const kind = param(req, "kind");
  if (!isKind(kind)) {
    res.status(400).json({ error: "Jenis harus anime, manga, movie, atau tv" });
    return;
  }

  const query = q(req, "q").trim();
  if (!query) {
    res.status(400).json({ error: "Parameter q wajib" });
    return;
  }

  // Fallback berantai: banyak provider mati/diblokir dari IP server, jadi
  // pencarian mencoba provider berikutnya sampai ada yang berhasil.
  // Provider yang diminta eksplisit lewat ?provider= tetap dipakai tunggal.
  const chain = providerChain(kind, q(req, "provider") || undefined);
  let firstSuccess: { name: string; data: SearchPayload & { results?: unknown[] } } | null = null;
  let lastError: unknown = null;
  let lastName = chain[chain.length - 1]?.name ?? kind;

  for (const entry of chain) {
    lastName = entry.name;
    const instance = getInstance(entry);
    try {
      const data = await cached<SearchPayload & { results?: unknown[] }>(
        `search:${kind}:${entry.name}:${query}`,
        async () => (await instance.search(query)) as SearchPayload,
      );
      if (Array.isArray(data.results) && data.results.length > 0) {
        res.json({ provider: entry.name, ...data });
        return;
      }
      if (!firstSuccess) firstSuccess = { name: entry.name, data };
    } catch (error) {
      lastError = error;
    }
  }

  if (firstSuccess) {
    res.json({ provider: firstSuccess.name, ...firstSuccess.data });
    return;
  }
  res.status(502).json({ error: messageOf(lastError), provider: lastName });
});

app.get("/info/:kind/:id", requireToken, async (req, res) => {
  const kind = param(req, "kind");
  if (!isKind(kind)) {
    res.status(400).json({ error: "Jenis tidak dikenal" });
    return;
  }

  const entry = getProvider(kind, q(req, "provider"));
  const instance = getInstance(entry);
  const id = param(req, "id");

  try {
    const data = await cached<InfoPayload>(`info:${kind}:${entry.name}:${id}`, async () => {
      if (kind === "anime") {
        return (await (instance as AnimeLike).fetchAnimeInfo(id)) as InfoPayload;
      }
      if (kind === "manga") {
        return (await (instance as MangaLike).fetchMangaInfo(id)) as InfoPayload;
      }
      const type = q(req, "type", "movie") === "tv" ? "tv" : "movie";
      return (await (instance as MovieLike).fetchMediaInfo(id, type)) as InfoPayload;
    });

    res.json({ provider: entry.name, ...data });
  } catch (error) {
    res.status(502).json({ error: messageOf(error), provider: entry.name });
  }
});

app.get("/sources/:kind/:id", requireToken, async (req, res) => {
  const kind = param(req, "kind");
  if (kind !== "anime" && kind !== "movie" && kind !== "tv") {
    res.status(400).json({ error: "Sumber hanya untuk anime, movie, atau tv" });
    return;
  }

  const entry = getProvider(kind, q(req, "provider"));
  const instance = getInstance(entry);
  const episodeId = param(req, "id");
  const mediaId = q(req, "media");
  const referer = q(req, "referer") || undefined;

  if (kind !== "anime" && !mediaId) {
    res.status(400).json({ error: "Parameter media (id film/serial) wajib untuk kind ini" });
    return;
  }

  try {
    const data = (
      kind === "anime"
        ? await (instance as AnimeLike).fetchEpisodeSources(episodeId)
        : await (instance as MovieLike).fetchEpisodeSources(episodeId, mediaId)
    ) as PlayableSources;

    // Semua URL diproksi dengan tanda tangan; browser tidak pernah memanggil
    // sumber langsung, jadi header Referer tetap benar dan CORS tidak masalah.
    const sources = (data.sources ?? []).map((source) => ({
      quality: source.quality ?? "auto",
      isM3U8: Boolean(source.isM3U8),
      url: `/proxy?token=${encodeURIComponent(signUrl(source.url, referer ?? mediaId))}`,
    }));

    res.json({ provider: entry.name, sources, subtitles: data.subtitles ?? [] });
  } catch (error) {
    res.status(502).json({ error: messageOf(error), provider: entry.name });
  }
});

app.get("/pages/:kind/:id", requireToken, async (req, res) => {
  const kind = param(req, "kind");
  if (kind !== "manga") {
    res.status(400).json({ error: "Halaman hanya untuk manga" });
    return;
  }

  const entry = getProvider("manga", q(req, "provider"));
  const instance = getInstance(entry) as MangaLike;
  const chapterId = param(req, "id");

  try {
    const pages = await cached<ChapterPage[]>(`pages:${entry.name}:${chapterId}`, async () => {
      return (await instance.fetchChapterPages(chapterId)) as ChapterPage[];
    });

    res.json({
      provider: entry.name,
      pages: pages.map((page) => ({
        page: page.page,
        url: `/proxy?token=${encodeURIComponent(signUrl(page.img, page.headerForImage?.Referer))}`,
      })),
    });
  } catch (error) {
    res.status(502).json({ error: messageOf(error), provider: entry.name });
  }
});

const ALLOWED_PROXY_HOSTS = new Set(
  (process.env.PROXY_ALLOWED_HOSTS ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean),
);

app.get("/proxy", async (req, res) => {
  const token = q(req, "token");
  const target = verifyToken(token);
  if (!target) {
    res.status(403).json({ error: "Token proxy tidak valid atau kedaluwarsa" });
    return;
  }

  let url: URL;
  try {
    url = assertPublicUrl(target.url);
  } catch (error) {
    res.status(400).json({ error: messageOf(error) });
    return;
  }

  if (ALLOWED_PROXY_HOSTS.size > 0 && !ALLOWED_PROXY_HOSTS.has(url.hostname.toLowerCase())) {
    res.status(403).json({ error: "Host tidak ada di allowlist" });
    return;
  }

  const headers: Record<string, string> = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
    Accept: "*/*",
  };
  if (target.referer) headers.Referer = target.referer;

  try {
    const upstream = await fetch(url, { headers, redirect: "follow" });
    if (!upstream.ok || !upstream.body) {
      res.status(upstream.status || 502).json({ error: `Sumber menjawab ${upstream.status}` });
      return;
    }

    const contentType = upstream.headers.get("content-type");

    if (looksLikePlaylist(url, contentType)) {
      // Tulis ulang playlist: setiap segmen juga lewat proxy, dengan token baru.
      const text = await upstream.text();
      const base = url;
      const rewritten = text
        .split(/\r?\n/)
        .map((line) => {
          const trimmed = line.trim();
          if (!trimmed) return line;
          if (trimmed.startsWith("#")) return line;

          try {
            const absolute = new URL(trimmed, base).toString();
            return `/proxy?token=${encodeURIComponent(signUrl(absolute, target.referer))}`;
          } catch {
            return line;
          }
        })
        .join("\n");

      res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
      res.setHeader("Cache-Control", "no-store");
      res.send(rewritten);
      return;
    }

    res.setHeader("Content-Type", contentType ?? "application/octet-stream");
    const length = upstream.headers.get("content-length");
    if (length) res.setHeader("Content-Length", length);
    res.setHeader("Cache-Control", "private, max-age=3600");
    Readable.fromWeb(upstream.body as never).pipe(res);
  } catch (error) {
    res.status(502).json({ error: messageOf(error) });
  }
});

app.get("/music/search", requireToken, async (req, res) => {
  const query = q(req, "q").trim();
  if (!query) {
    res.status(400).json({ error: "Parameter q wajib" });
    return;
  }
  try {
    const results = await searchMusic(query);
    res.json({ provider: "ytmusic", results });
  } catch (error) {
    res.status(502).json({ error: messageOf(error), provider: "ytmusic" });
  }
});

app.get("/music/stream/:id", requireToken, async (req, res) => {
  try {
    const audio = await getMusicAudio(param(req, "id"));
    res.json({ provider: "ytmusic", url: audio.url, mime: audio.mime });
  } catch (error) {
    res.status(502).json({ error: messageOf(error), provider: "ytmusic" });
  }
});

app.get("/diag/tmdb", requireToken, async (req, res) => {
  const key = process.env.TMDB_API_KEY?.trim();
  if (!key) {
    res.json({ configured: false });
    return;
  }
  const started = Date.now();
  try {
    const upstream = await fetch(
      `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(q(req, "q", "inception"))}&api_key=${encodeURIComponent(key)}`,
      { signal: AbortSignal.timeout(10_000) },
    );
    const json = (await upstream.json().catch(() => null)) as { results?: unknown[] } | null;
    res.json({
      configured: true,
      ms: Date.now() - started,
      status: upstream.status,
      count: Array.isArray(json?.results) ? json.results.length : null,
    });
  } catch (error) {
    res.json({ configured: true, ms: Date.now() - started, status: 0, error: messageOf(error) });
  }
});

// Diagnostik Gutendex dari IP server ini: membuktikan apakah pencarian buku
// gagal di produksi karena IP datacenter, atau karena kode aplikasi.
app.get("/diag/books", requireToken, async (req, res) => {
  const started = Date.now();
  try {
    const upstream = await fetch(
      `https://gutendex.com/books/?search=${encodeURIComponent(q(req, "q", "meditations"))}`,
      {
        headers: { Accept: "application/json", "User-Agent": "AltairsWorkspace/0.1 (personal library)" },
        signal: AbortSignal.timeout(10_000),
      },
    );
    const json = (await upstream.json().catch(() => null)) as { results?: unknown[] } | null;
    res.json({
      ms: Date.now() - started,
      status: upstream.status,
      count: Array.isArray(json?.results) ? json.results.length : null,
    });
  } catch (error) {
    res.json({ ms: Date.now() - started, status: 0, error: messageOf(error) });
  }
});

app.use((_req, res) => {
  res.status(404).json({ error: "Rute tidak ditemukan" });
});

export default app;

export type { MediaKind };
