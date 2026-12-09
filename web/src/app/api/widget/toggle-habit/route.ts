import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getTodayDate } from "@/lib/daily";
import { z } from "zod";

export const dynamic = "force-dynamic";

/** Centang habit dari widget Android memakai token perangkat yang sama. */
export async function POST(request: Request) {
  const expected = process.env.WIDGET_TOKEN?.trim();
  if (!expected) return NextResponse.json({ error: "WIDGET_TOKEN belum diatur." }, { status: 503 });

  const body = (await request.json().catch(() => null)) as { token?: string; habitId?: string } | null;
  if (!body?.token || body.token !== expected) {
    return NextResponse.json({ error: "Token tidak valid." }, { status: 401 });
  }
  if (!body.habitId || !z.uuid().safeParse(body.habitId).success) {
    return NextResponse.json({ error: "habitId tidak valid." }, { status: 400 });
  }
  const client = db();
  if (!client) return NextResponse.json({ error: "Database belum tersambung." }, { status: 503 });

  try {
    const date = await getTodayDate();
    await client`select * from toggle_habit(${body.habitId}::uuid, ${date}::date)`;
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal mencentang habit." },
      { status: 502 },
    );
  }
}
