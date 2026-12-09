"use server";

import { revalidatePath } from "next/cache";
import { db } from "./db";
import { encryptSecret, isEncryptionConfigured } from "./crypto";
import { z } from "zod";

export type JarvisActionResult =
  | { status: "ok" }
  | { status: "error"; code: "db" | "invalid" | "noKey" };

export async function addMemoryAction(formData: FormData): Promise<JarvisActionResult> {
  const content = String(formData.get("content") ?? "").trim().slice(0, 1000);
  const kindRaw = String(formData.get("kind") ?? "fact");
  if (!content) return { status: "error", code: "invalid" };
  const kind = ["fact", "preference", "pattern", "summary"].includes(kindRaw) ? kindRaw : "fact";
  const client = db();
  if (!client) return { status: "error", code: "db" };
  try {
    await client`insert into ai_memories (kind, content) values (${kind}, ${content})`;
    revalidatePath("/jarvis");
    return { status: "ok" };
  } catch {
    return { status: "error", code: "db" };
  }
}

export async function deleteMemoryAction(memoryId: string): Promise<JarvisActionResult> {
  if (!z.uuid().safeParse(memoryId).success) return { status: "error", code: "invalid" };
  const client = db();
  if (!client) return { status: "error", code: "db" };
  try {
    await client`delete from ai_memories where id = ${memoryId}::uuid`;
    revalidatePath("/jarvis");
    return { status: "ok" };
  } catch {
    return { status: "error", code: "db" };
  }
}

const aiSettingsSchema = z.object({
  baseUrl: z.string().trim().url().max(500).optional(),
  model: z.string().trim().max(120).optional(),
  apiKey: z.string().trim().max(500).optional(),
});

/** Simpan konfigurasi AI (key terenkripsi) ke app_settings. Key kosong = pertahankan lama. */
export async function saveAiSettingsAction(formData: FormData): Promise<JarvisActionResult> {
  const parsed = aiSettingsSchema.safeParse({
    baseUrl: (formData.get("baseUrl") as string) || undefined,
    model: (formData.get("model") as string) || undefined,
    apiKey: (formData.get("apiKey") as string) || undefined,
  });
  if (!parsed.success) return { status: "error", code: "invalid" };
  if (parsed.data.apiKey && !isEncryptionConfigured()) return { status: "error", code: "noKey" };
  const client = db();
  if (!client) return { status: "error", code: "db" };
  try {
    const enc = parsed.data.apiKey ? encryptSecret(parsed.data.apiKey) : null;
    await client`
      insert into app_settings (id, ai_base_url, ai_api_key_enc, ai_model)
      values (true, ${parsed.data.baseUrl ?? null}, ${enc}, ${parsed.data.model ?? null})
      on conflict (id) do update set
        ai_base_url = coalesce(excluded.ai_base_url, app_settings.ai_base_url),
        ai_api_key_enc = coalesce(excluded.ai_api_key_enc, app_settings.ai_api_key_enc),
        ai_model = coalesce(excluded.ai_model, app_settings.ai_model)
    `;
    revalidatePath("/settings");
    revalidatePath("/jarvis");
    return { status: "ok" };
  } catch {
    return { status: "error", code: "db" };
  }
}
