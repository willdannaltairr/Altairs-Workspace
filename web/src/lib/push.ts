import { createRequire } from "node:module";
import { db } from "./db";

const requireFn = createRequire(import.meta.url);
const webPush = requireFn("web-push") as typeof import("web-push");

function vapidConfigured(): boolean {
  return Boolean(process.env.VAPID_PUBLIC_KEY?.trim() && process.env.VAPID_PRIVATE_KEY?.trim());
}

function configure() {
  if (!vapidConfigured()) return false;
  webPush.setVapidDetails(
    process.env.VAPID_SUBJECT?.trim() || "mailto:altair@example.com",
    process.env.VAPID_PUBLIC_KEY!.trim(),
    process.env.VAPID_PRIVATE_KEY!.trim(),
  );
  return true;
}

export function getVapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY?.trim() || null;
}

/** Kirim push ke semua langganan aktif; langganan mati (404/410) dibersihkan. */
export async function sendPushToAll(title: string, body: string, url = "/"): Promise<number> {
  if (!configure()) return 0;
  const client = db();
  if (!client) return 0;
  const rows = await client<Array<{ id: string; endpoint: string; p256dh: string; auth: string }>>`
    select id::text as id, endpoint, p256dh, auth from push_subscriptions
  `;
  let sent = 0;
  for (const row of rows) {
    try {
      await webPush.sendNotification(
        { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
        JSON.stringify({ title, body, url }),
      );
      sent += 1;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await client`delete from push_subscriptions where id = ${row.id}::uuid`;
      }
    }
  }
  return sent;
}
