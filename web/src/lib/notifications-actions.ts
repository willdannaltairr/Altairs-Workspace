"use server";

import { revalidatePath } from "next/cache";
import { db } from "./db";
import { getTodayDate } from "./daily";
import { zonedTimeToUtc } from "./reminders";
import { z } from "zod";

export type NotificationActionResult =
  | { status: "ok" }
  | { status: "error"; code: "db" | "invalid" };

export async function createReminderAction(formData: FormData): Promise<NotificationActionResult> {
  const title = String(formData.get("title") ?? "").trim().slice(0, 200);
  const time = String(formData.get("time") ?? "").trim();
  const freq = String(formData.get("freq") ?? "daily");
  if (!title || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !["daily", "weekly", "monthly"].includes(freq)) {
    return { status: "error", code: "invalid" };
  }
  const byday = formData.getAll("byday").map(String).filter((d) => ["MO", "TU", "WE", "TH", "FR", "SA", "SU"].includes(d));
  const byMonthDay = String(formData.get("byMonthDay") ?? "").trim();
  let rrule = `FREQ=${freq.toUpperCase()}`;
  if (freq === "weekly" && byday.length > 0) rrule += `;BYDAY=${byday.join(",")}`;
  if (freq === "monthly" && byMonthDay) rrule += `;BYMONTHDAY=${Number.parseInt(byMonthDay, 10)}`;

  const client = db();
  if (!client) return { status: "error", code: "db" };
  try {
    const date = await getTodayDate();
    const nextRun = zonedTimeToUtc(date, time, "Asia/Jakarta");
    if (nextRun <= new Date()) nextRun.setUTCDate(nextRun.getUTCDate() + 1);
    await client`
      insert into reminders (title, body, url, rrule, timezone, channel, next_run_at)
      values (${title}, ${String(formData.get("body") ?? "").trim().slice(0, 500) || null},
              ${String(formData.get("url") ?? "").trim().slice(0, 300) || null},
              ${rrule}, 'Asia/Jakarta', 'both', ${nextRun.toISOString()}::timestamptz)
    `;
    revalidatePath("/notifications");
    return { status: "ok" };
  } catch {
    return { status: "error", code: "db" };
  }
}

export async function deleteReminderAction(reminderId: string): Promise<NotificationActionResult> {
  if (!z.uuid().safeParse(reminderId).success) return { status: "error", code: "invalid" };
  const client = db();
  if (!client) return { status: "error", code: "db" };
  try {
    await client`delete from reminders where id = ${reminderId}::uuid`;
    revalidatePath("/notifications");
    return { status: "ok" };
  } catch {
    return { status: "error", code: "db" };
  }
}
