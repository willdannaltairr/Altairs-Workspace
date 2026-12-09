"use server";

import { revalidatePath } from "next/cache";
import { db } from "./db";
import { getTodayDate } from "./daily";
import { z } from "zod";

export type MediaActionResult =
  | { status: "ok"; id?: string }
  | { status: "error"; code: "db" | "invalid" };

const ok: MediaActionResult = { status: "ok" };
const dbError: MediaActionResult = { status: "error", code: "db" };
const invalid: MediaActionResult = { status: "error", code: "invalid" };

const trackSchema = z.object({
  type: z.enum(["anime", "manga", "manhua", "manhwa", "movie", "tv", "book", "music"]),
  provider: z.string().trim().min(1).max(80),
  providerId: z.string().trim().min(1).max(500),
  title: z.string().trim().min(1).max(300),
  image: z.string().max(1000).optional(),
  status: z.enum(["planned", "in_progress", "completed", "paused", "dropped"]).optional(),
  rating: z.coerce.number().int().min(1).max(10).optional(),
  unit: z.coerce.number().min(0).optional(),
  percent: z.coerce.number().min(0).max(100).optional(),
  externalUrl: z.string().max(1000).optional(),
});

/** Catat media ke rak + progres (dipanggil pemain/reader secara berkala). */
export async function trackMediaAction(formData: FormData): Promise<MediaActionResult> {
  const parsed = trackSchema.safeParse({
    type: formData.get("type"),
    provider: formData.get("provider"),
    providerId: formData.get("providerId"),
    title: formData.get("title"),
    image: (formData.get("image") as string) || undefined,
    status: (formData.get("status") as string) || undefined,
    rating: (formData.get("rating") as string) || undefined,
    unit: (formData.get("unit") as string) || undefined,
    percent: (formData.get("percent") as string) || undefined,
    externalUrl: (formData.get("externalUrl") as string) || undefined,
  });
  if (!parsed.success) return invalid;
  const client = db();
  if (!client) return dbError;
  const p = parsed.data;
  try {
    const rows = await client<Array<{ id: string }>>`
      insert into media_items (type, provider, provider_id, title, cover_url, status, rating, current_unit, external_url, started_at)
      values (${p.type}::media_type_t, ${p.provider}, ${p.providerId}, ${p.title}, ${p.image ?? null},
              ${p.status ?? "in_progress"}::media_status_t, ${p.rating ?? null}, ${p.unit ?? 0},
              ${p.externalUrl ?? null}, case when ${(p.status ?? "in_progress")} = 'in_progress' then current_date else null end)
      on conflict (type, provider, provider_id) do update set
        title = excluded.title,
        cover_url = coalesce(excluded.cover_url, media_items.cover_url),
        status = excluded.status,
        rating = coalesce(excluded.rating, media_items.rating),
        current_unit = greatest(media_items.current_unit, excluded.current_unit),
        started_at = coalesce(media_items.started_at, excluded.started_at),
        completed_at = case when excluded.status = 'completed' then current_date else media_items.completed_at end
      returning id::text as id
    `;
    const id = rows[0].id;
    if (p.percent != null) {
      const date = await getTodayDate();
      await client`
        insert into media_progress (media_item_id, date, unit, percent)
        values (${id}::uuid, ${date}::date, ${p.unit ?? null}, ${p.percent})
      `;
    }
    revalidatePath("/library");
    revalidatePath("/");
    return { status: "ok", id };
  } catch {
    return dbError;
  }
}

const statusSchema = z.object({
  id: z.uuid(),
  status: z.enum(["planned", "in_progress", "completed", "paused", "dropped"]),
  rating: z.coerce.number().int().min(1).max(10).optional(),
});

export async function setMediaStatusAction(formData: FormData): Promise<MediaActionResult> {
  const parsed = statusSchema.safeParse({
    id: formData.get("id"),
    status: formData.get("status"),
    rating: (formData.get("rating") as string) || undefined,
  });
  if (!parsed.success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      update media_items
      set status = ${parsed.data.status}::media_status_t,
          rating = coalesce(${parsed.data.rating ?? null}, rating),
          completed_at = case when ${parsed.data.status} = 'completed' then current_date else completed_at end,
          started_at = case when ${parsed.data.status} = 'in_progress' then coalesce(started_at, current_date) else started_at end
      where id = ${parsed.data.id}::uuid
    `;
    revalidatePath("/library");
    revalidatePath("/");
    return ok;
  } catch {
    return dbError;
  }
}
