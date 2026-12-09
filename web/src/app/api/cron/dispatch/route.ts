import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getTodayDate } from "@/lib/daily";
import { runDueRecurring } from "@/lib/recurring-run";
import { fireDueReminders } from "@/lib/reminders";

export const dynamic = "force-dynamic";

/**
 * Titik masuk penjadwal eksternal (cron-job.org, Fase 7 akan menambah
 * pengingat + Web Push). Untuk sekarang tugasnya satu: menyegarkan snapshot
 * harian agar tren tidak bergantung pada kunjungan halaman.
 *
 * Auth: header `x-cron-secret` atau `?token=` harus sama dengan CRON_SECRET.
 */
export async function POST(request: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return NextResponse.json({ ok: false, error: "CRON_SECRET belum diatur" }, { status: 503 });
  }
  const provided =
    request.headers.get("x-cron-secret") ??
    new URL(request.url).searchParams.get("token") ??
    "";
  if (provided !== expected) {
    return NextResponse.json({ ok: false, error: "Tidak diizinkan" }, { status: 401 });
  }

  const client = db();
  if (!client) {
    return NextResponse.json({ ok: false, error: "Database belum tersambung" }, { status: 503 });
  }

  try {
    const date = await getTodayDate();
    const rows = await client<Array<{ balance_score: number | null }>>`
      select balance_score from refresh_daily_snapshot(${date}::date)
    `;
    const recurringRan = await runDueRecurring().catch(() => 0);
    const remindersFired = await fireDueReminders().catch(() => 0);
    return NextResponse.json(
      { ok: true, date, balanceScore: rows[0]?.balance_score ?? null, recurringRan, remindersFired },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}
