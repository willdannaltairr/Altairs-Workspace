import { isIP } from "node:net";

/**
 * Tolak alamat internal sebelum fetch. Ini mencegah service dipakai untuk
 * memindai jaringan lokal (SSRF) lewat URL yang ditandatangani sekalipun —
 * karena penyedia bisa saja mengembalikan URL internal.
 */
export function assertPublicUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("URL tidak valid");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Hanya http/https yang diizinkan");
  }

  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();

  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal")) {
    throw new Error("Host internal ditolak");
  }

  if (isIP(host)) {
    if (host === "::1" || host === "0:0:0:0:0:0:0:1") throw new Error("Host internal ditolak");
    if (host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80")) {
      throw new Error("Host internal ditolak");
    }
    const parts = host.split(".").map(Number);
    if (parts.length === 4) {
      const [a, b] = parts;
      if (
        a === 10 ||
        a === 127 ||
        (a === 172 && b !== undefined && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 169 && b === 254) ||
        a === 0
      ) {
        throw new Error("Host internal ditolak");
      }
    }
  }

  return url;
}

/** Cabang m3u8 dipakai untuk menulis ulang playlist agar segmen lewat proxy. */
export function looksLikePlaylist(url: URL, contentType: string | null): boolean {
  if (url.pathname.toLowerCase().endsWith(".m3u8")) return true;
  return Boolean(contentType && contentType.includes("mpegurl"));
}
