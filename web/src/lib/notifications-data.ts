import { db } from "./db";
import type { DailyResult } from "./daily-types";
import type { ReminderRow } from "./reminders";

export type NotificationRow = {
  id: string;
  title: string;
  body: string | null;
  url: string | null;
  kind: string;
  read: boolean;
  createdAt: string;
};

export async function getNotificationsData(): Promise<DailyResult<{ notifications: NotificationRow[]; reminders: ReminderRow[] }>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const notifications = await client<Array<{ id: string; title: string; body: string | null; url: string | null; kind: string; read_at: string | null; created_at: string }>>`
      select id::text as id, title, body, url, kind, read_at::text as read_at, created_at::text as created_at
      from notifications order by created_at desc limit 30
    `;
    const reminders = await client<Array<{ id: string; title: string; body: string | null; url: string | null; rrule: string; timezone: string; channel: string; next_run_at: string; active: boolean }>>`
      select id::text as id, title, body, url, rrule, timezone, channel, next_run_at::text as next_run_at, active
      from reminders order by next_run_at asc limit 30
    `;
    return {
      state: "ready",
      data: {
        notifications: notifications.map((n) => ({ id: n.id, title: n.title, body: n.body, url: n.url, kind: n.kind, read: n.read_at !== null, createdAt: n.created_at })),
        reminders: reminders.map((r) => ({
          id: r.id, title: r.title, body: r.body, url: r.url, rrule: r.rrule,
          timezone: r.timezone, channel: r.channel, nextRunAt: r.next_run_at, active: r.active,
        })),
      },
    };
  } catch (error) {
    return { state: "error", message: error instanceof Error ? error.message : String(error) };
  }
}
