import { scrypt as scryptCallback, timingSafeEqual, type ScryptOptions } from "node:crypto";

function deriveKey(
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, keylen, options, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

/**
 * Format: scrypt:N:r:p:salt(base64url):hash(base64url)
 *
 * Pemisah ':' dipilih dengan sengaja. Format lama memakai '$', dan Next.js
 * meng-expand '$' pada nilai .env sehingga hash rusak tanpa error:
 *   scrypt$32768$8$3$… → scrypt2768=…
 * Format '$' tetap diterima agar hash lama tidak langsung mati, tetapi hanya
 * bila nilainya utuh.
 */
export function parseHash(stored: string):
  | { N: number; r: number; p: number; salt: Buffer; hash: Buffer }
  | null {
  const trimmed = stored.trim();
  const parts = trimmed.includes(":") ? trimmed.split(":") : trimmed.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return null;

  const [, nRaw, rRaw, pRaw, saltB64, hashB64] = parts;
  const N = Number(nRaw);
  const r = Number(rRaw);
  const p = Number(pRaw);

  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) return null;
  // Batas atas mencegah hash yang dimodifikasi menghabiskan CPU server.
  if (N < 2 ** 14 || N > 2 ** 17 || r < 1 || r > 16 || p < 1 || p > 4) return null;

  const salt = Buffer.from(saltB64 ?? "", "base64");
  const hash = Buffer.from(hashB64 ?? "", "base64");
  if (salt.length < 16 || hash.length < 32) return null;

  return { N, r, p, salt, hash };
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parsed = parseHash(stored);
  if (!parsed) return false;

  const { N, r, p, salt, hash } = parsed;
  // maxmem harus eksplisit: 128 * N * r bisa melewati batas bawaan Node (32 MiB).
  const maxmem = 128 * N * r * 2;
  const derived = await deriveKey(password, salt, hash.length, { N, r, p, maxmem });
  return derived.length === hash.length && timingSafeEqual(derived, hash);
}
