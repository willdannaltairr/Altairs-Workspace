import { NextResponse } from "next/server";
import { hasSession } from "@/lib/auth/session";
import { db, localDate } from "@/lib/db";

export const runtime = "nodejs";

const TABLES = [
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
] as const;

/**
 * Bukti bahwa SQL sudah dijalankan: memeriksa tabel inti dan fungsi dashboard.
 * Tidak pernah mengembalikan isi data.
 */
export async function GET() {
  // Proxy sudah menjaga path ini, tetapi pemeriksaan ulang membuat pemanggil
  // non-browser mendapat 401 JSON, bukan halaman login hasil pengalihan —
  // sekaligus memenuhi aturan "setiap route handler memeriksa sesi".
  if (!(await hasSession())) {
    return NextResponse.json({ error: "Tidak ada sesi." }, { status: 401 });
  }

  const client = db();
  if (!client) {
    return NextResponse.json({ ok: false, reason: "DATABASE_URL belum diisi" }, { status: 503 });
  }

  const checks: Record<string, boolean> = {};

  for (const table of TABLES) {
    try {
      // Nama tabel berasal dari daftar tetap di atas, bukan input pengguna.
      await client`select 1 from ${client(table)} limit 1`;
      checks[table] = true;
    } catch {
      checks[table] = false;
    }
  }

  try {
    await client`select dashboard_summary(${localDate()})`;
    checks.dashboard_summary = true;
  } catch {
    checks.dashboard_summary = false;
  }

  const ok = Object.values(checks).every(Boolean);
  return NextResponse.json({ ok, checks }, { status: ok ? 200 : 500 });
}
