import { db } from "./db";
import { routineDueOn } from "./daily";
import { sendPushToAll } from "./push";

export type ReminderRow = {
  id: string;
  title: string;
  body: string | null;
  url: string | null;
  rrule: string;
  timezone: string;
  channel: string;
  nextRunAt: string;
  active: boolean;
};

/** Perkiraan offset jam zona waktu Indonesia untuk konversi waktu lokal → UTC. */
export function tzOffsetHours(timeZone: string): number {
  if (/Makassar|Bali|Pontianak/i.test(timeZone)) return 8;
  if (/Jayapura/i.test(timeZone)) return 9;
  if (/Jakarta|Asia|WIB/i.test(timeZone)) return 7;
  return 7;
}

/** Waktu lokal (tanggal + HH:mm di zona) → ISO UTC. */
export function zonedTimeToUtc(dateStr: string, hhmm: string, timeZone: string): Date {
  const [h, m] = hhmm.split(":").map(Number);
  const utc = Date.UTC(Number(dateStr.slice(0, 4)), Number(dateStr.slice(5, 7)) - 1, Number(dateStr.slice(8, 10)), (h ?? 0) - tzOffsetHours(timeZone), m ?? 0);
  return new Date(utc);
}

/** Kemunculan berikutnya dari RRULE sederhana setelah `from`. */
export function nextRunAfter(rrule: string, from: Date): Date {
  const freq = rrule.includes("WEEKLY") ? "weekly" : rrule.includes("MONTHLY") ? "monthly" : "daily";
  const createdAt = from.toISOString().slice(0, 10);
  const cursor = new Date(from);
  for (let i = 0; i < 370; i++) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const dayStr = cursor.toISOString().slice(0, 10);
    if (routineDueOn({ cadence: freq, rrule, createdAt }, dayStr)) return cursor;
  }
  return cursor;
}

/** Tembak reminder jatuh tempo: baris notifikasi + push (bila channel cocok) + jadwalkan ulang. */
export async function fireDueReminders(): Promise<number> {
  const client = db();
  if (!client) return 0;
  const due = await client<Array<{ id: string; title: string; body: string | null; url: string | null; rrule: string; channel: string; next_run_at: string }>>`
    select id::text as id, title, body, url, rrule, channel, next_run_at::text as next_run_at
    from reminders
    where active and next_run_at <= now()
    order by next_run_at
    limit 20
  `;
  for (const row of due) {
    await client`
      insert into notifications (title, body, url, kind) values (${row.title}, ${row.body}, ${row.url}, 'reminder')
    `;
    if (row.channel === "push" || row.channel === "both") {
      await sendPushToAll(row.title, row.body ?? "", row.url ?? "/");
    }
    const next = nextRunAfter(row.rrule, new Date(row.next_run_at));
    await client`
      update reminders set last_fired_at = now(), next_run_at = ${next.toISOString()}::timestamptz where id = ${row.id}::uuid
    `;
  }
  return due.length;
}
