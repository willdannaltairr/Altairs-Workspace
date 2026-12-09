"use server";

import { revalidatePath } from "next/cache";
import { db } from "./db";
import { encryptSecret, isEncryptionConfigured } from "./crypto";
import { PROVIDERS, type Provider } from "./integrations";
import { z } from "zod";

export type IntegrationActionResult =
  | { status: "ok" }
  | { status: "error"; code: "db" | "invalid" | "noKey" };

const schema = z.object({
  provider: z.enum(["github", "chess", "lichess", "duolingo"]),
  username: z.string().trim().max(100).optional(),
  token: z.string().trim().max(500).optional(),
});

/** Simpan username + token terenkripsi (token kosong = pertahankan yang lama). */
export async function saveIntegrationAction(formData: FormData): Promise<IntegrationActionResult> {
  const parsed = schema.safeParse({
    provider: formData.get("provider"),
    username: (formData.get("username") as string) || undefined,
    token: (formData.get("token") as string) || undefined,
  });
  if (!parsed.success) return { status: "error", code: "invalid" };
  const { provider, username, token } = parsed.data;
  if (token && !isEncryptionConfigured()) return { status: "error", code: "noKey" };
  const client = db();
  if (!client) return { status: "error", code: "db" };
  try {
    const enc = token ? encryptSecret(token) : null;
    await client`
      insert into integration_tokens (provider, username, token_enc)
      values (${provider}::text, ${username ?? null}, ${enc})
      on conflict (provider) do update set
        username = coalesce(excluded.username, integration_tokens.username),
        token_enc = coalesce(excluded.token_enc, integration_tokens.token_enc)
    `;
    revalidatePath("/integrations");
    revalidatePath("/showcase");
    return { status: "ok" };
  } catch {
    return { status: "error", code: "db" };
  }
}

export async function clearIntegrationAction(provider: Provider): Promise<IntegrationActionResult> {
  if (!PROVIDERS.includes(provider)) return { status: "error", code: "invalid" };
  const client = db();
  if (!client) return { status: "error", code: "db" };
  try {
    await client`delete from integration_tokens where provider = ${provider}`;
    revalidatePath("/integrations");
    return { status: "ok" };
  } catch {
    return { status: "error", code: "db" };
  }
}
