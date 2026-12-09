import { NextResponse } from "next/server";
import { hasSession } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await hasSession())) return NextResponse.json({ error: "Tidak ada sesi." }, { status: 401 });
  const client = db();
  if (!client) return NextResponse.json({ items: [], unread: 0 });
  try {
    const rows = await client<Array<{ id: string; title: string; body: string | null; url: string | null; kind: string; read_at: string | null; created_at: string }>>`
      select id::text as id, title, body, url, kind, read_at::text as read_at, created_at::text as created_at
      from notifications order by created_at desc limit 30
    `;
    const unread = rows.filter((r) => !r.read_at).length;
    return NextResponse.json({ items: rows, unread }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ items: [], unread: 0 });
  }
}

export async function POST(request: Request) {
  if (!(await hasSession())) return NextResponse.json({ error: "Tidak ada sesi." }, { status: 401 });
  const client = db();
  if (!client) return NextResponse.json({ error: "Database belum tersambung." }, { status: 503 });
  const body = (await request.json().catch(() => null)) as { id?: string } | null;
  try {
    if (body?.id) {
      await client`update notifications set read_at = now() where id = ${body.id}::uuid and read_at is null`;
    } else {
      await client`update notifications set read_at = now() where read_at is null`;
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui notifikasi." }, { status: 502 });
  }
}
