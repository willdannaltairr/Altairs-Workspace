import { NextResponse } from "next/server";
import { db, localDate } from "@/lib/db";

export const runtime = "nodejs";

/**
 * Bukti bahwa SQL sudah dijalankan: memeriksa tabel inti dan fungsi dashboard.
 * Tidak pernah mengembalikan isi data.
 */
export async function GET() {
  const client = db();
  if (!client) {
    return NextResponse.json({ ok: false, reason: "env belum diisi" }, { status: 503 });
  }

  const checks: Record<string, boolean> = {};

  for (const table of [
    "app_settings",
    "profiles",
    "tastes",
    "habits",
    "tasks",
    "goals",
    "notes",
    "media_items",
    "transactions",
    "quotes",
    "life_constraints",
  ]) {
    const { error } = await client.from(table).select("*", { head: true, count: "exact" }).limit(1);
    checks[table] = !error;
  }

  const { error: fnError } = await client.rpc("dashboard_summary", { p_date: localDate() });
  checks.dashboard_summary = !fnError;

  const ok = Object.values(checks).every(Boolean);
  return NextResponse.json({ ok, checks }, { status: ok ? 200 : 500 });
}
