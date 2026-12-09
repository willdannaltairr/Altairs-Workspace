import { db } from "./db";
import { decryptSecret, isEncryptionConfigured } from "./crypto";

export type AiConfig = { baseUrl: string; apiKey: string; model: string } | null;

/**
 * Konfigurasi AI: environment (AI_BASE_URL/AI_API_KEY/AI_MODEL) didahulukan;
 * bila kosong, dibaca dari app_settings (key terenkripsi AES-256-GCM yang
 * disimpan lewat halaman Settings). Tidak ada keduanya → null.
 */
export async function getAiConfig(): Promise<AiConfig> {
  const envBase = process.env.AI_BASE_URL?.trim();
  const envKey = process.env.AI_API_KEY?.trim();
  if (envBase && envKey) {
    return { baseUrl: envBase.replace(/\/$/, ""), apiKey: envKey, model: process.env.AI_MODEL?.trim() || "gemini-2.5-flash" };
  }

  const client = db();
  if (!client) return null;
  try {
    const rows = await client<Array<{ ai_base_url: string | null; ai_api_key_enc: string | null; ai_model: string | null }>>`
      select ai_base_url, ai_api_key_enc, ai_model from app_settings where id = true
    `;
    const row = rows[0];
    if (!row?.ai_base_url || !row.ai_api_key_enc || !isEncryptionConfigured()) return null;
    let apiKey: string;
    try {
      apiKey = decryptSecret(row.ai_api_key_enc);
    } catch {
      return null;
    }
    return { baseUrl: row.ai_base_url.replace(/\/$/, ""), apiKey, model: row.ai_model?.trim() || "gemini-2.5-flash" };
  } catch {
    return null;
  }
}

export async function isAiConfigured(): Promise<boolean> {
  return (await getAiConfig()) !== null;
}
