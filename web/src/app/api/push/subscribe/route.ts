import { NextResponse } from "next/server";
import { hasSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getVapidPublicKey } from "@/lib/push";

export const dynamic = "force-dynamic";

type PushSubscriptionJson = {
  endpoint?: string;
  keys?: { p256dh?: string; auth?: string };
};

/** Kunci publik VAPID untuk klien (bukan rahasia; yang rahasia hanya di server). */
export async function GET() {
  if (!(await hasSession())) return NextResponse.json({ error: "Tidak ada sesi." }, { status: 401 });
  const publicKey = getVapidPublicKey();
  if (!publicKey) return NextResponse.json({ error: "VAPID belum dikonfigurasi." }, { status: 503 });
  return NextResponse.json({ publicKey });
}

export async function POST(request: Request) {
  if (!(await hasSession())) return NextResponse.json({ error: "Tidak ada sesi." }, { status: 401 });
  const client = db();
  if (!client) return NextResponse.json({ error: "Database belum tersambung." }, { status: 503 });

  const body = (await request.json().catch(() => null)) as PushSubscriptionJson | null;
  const endpoint = body?.endpoint?.trim();
  const p256dh = body?.keys?.p256dh?.trim();
  const auth = body?.keys?.auth?.trim();
  if (!endpoint || !p256dh || !auth) {
    return NextResponse.json({ error: "Langganan tidak lengkap." }, { status: 400 });
  }
  const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;
  try {
    await client`
      insert into push_subscriptions (endpoint, p256dh, auth, user_agent)
      values (${endpoint}, ${p256dh}, ${auth}, ${userAgent})
      on conflict (endpoint) do update set
        p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent, last_seen_at = now()
    `;
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan langganan." }, { status: 502 });
  }
}

export async function DELETE(request: Request) {
  if (!(await hasSession())) return NextResponse.json({ error: "Tidak ada sesi." }, { status: 401 });
  const client = db();
  if (!client) return NextResponse.json({ error: "Database belum tersambung." }, { status: 503 });
  const body = (await request.json().catch(() => null)) as { endpoint?: string } | null;
  if (!body?.endpoint) return NextResponse.json({ error: "Endpoint kosong." }, { status: 400 });
  try {
    await client`delete from push_subscriptions where endpoint = ${body.endpoint}`;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menghapus langganan." }, { status: 502 });
  }
}
