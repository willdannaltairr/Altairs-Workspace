/**
 * Memvalidasi tujuan setelah login.
 *
 * Hanya path internal yang diizinkan. Yang ditolak:
 *   //evil.com      → protocol-relative
 *   /\evil.com      → browser menormalkan "\" menjadi "/"
 *   /..//evil.com   → ambigu setelah normalisasi
 *   http://…        → absolut
 *   karakter kontrol
 */
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw) return "/";
  if (raw.length > 300) return "/";
  if (!raw.startsWith("/")) return "/";
  if (raw.startsWith("//") || raw.startsWith("/\\")) return "/";
  // Backslash di posisi mana pun bisa dinormalkan menjadi "/" oleh browser.
  if (raw.includes("\\")) return "/";
  if (/[\u0000-\u001F\u007F]/.test(raw)) return "/";

  try {
    const parsed = new URL(raw, "http://localhost");
    if (parsed.origin !== "http://localhost") return "/";
    if (!parsed.pathname.startsWith("/")) return "/";
    if (parsed.pathname.startsWith("//")) return "/";
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/";
  }
}
