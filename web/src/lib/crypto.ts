import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";

/**
 * Enkripsi AES-256-GCM untuk nilai rahasia yang disimpan di database
 * (token integrasi, key AI). Kunci berasal dari SETTINGS_ENCRYPTION_KEY:
 * hex 64 karakter dipakai langsung sebagai 32 byte; nilai lain di-hash
 * SHA-256 agar selalu 32 byte. Format simpan: v1.<iv>.<tag>.<ciphertext>
 * (base64url). Tanpa kunci, encrypt/decrypt melempar error yang jelas.
 */
function keyBytes(): Buffer {
  const raw = process.env.SETTINGS_ENCRYPTION_KEY?.trim() ?? "";
  if (!raw) throw new Error("SETTINGS_ENCRYPTION_KEY belum diatur");
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  return createHash("sha256").update(raw).digest();
}

export function isEncryptionConfigured(): boolean {
  return Boolean(process.env.SETTINGS_ENCRYPTION_KEY?.trim());
}

export function encryptSecret(plain: string): string {
  const key = keyBytes();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), ciphertext.toString("base64url")].join(".");
}

export function decryptSecret(stored: string): string {
  const parts = stored.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") throw new Error("Format rahasia tersimpan tidak dikenal");
  const [, ivB64, tagB64, dataB64] = parts;
  const decipher = createDecipheriv("aes-256-gcm", keyBytes(), Buffer.from(ivB64, "base64url"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64url")), decipher.final()]).toString("utf8");
}
