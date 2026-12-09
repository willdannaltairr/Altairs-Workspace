import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Membandingkan lewat SHA-256 lebih dulu: `timingSafeEqual` melempar bila
 * panjang berbeda, dan panjang token tidak boleh bocor lewat waktu respons.
 */
function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * Denyut kecil agar Supabase Free tidak dianggap menganggur.
 *
 * Free plan mem-pause project setelah ~7 hari tanpa aktivitas. Penjadwal
 * eksternal (cron-job.org) memanggil endpoint ini tiap 1–3 hari sehingga ada
 * satu query sungguhan ke database. Tidak mengembalikan data apa pun.
 */
export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET ?? "";

  // Header lebih dulu: query string tercatat di access log Vercel dan riwayat
  // URL penjadwal. `?token=` tetap diterima agar cron-job.org bisa dipakai
  // tanpa konfigurasi header tambahan.
  const header = request.headers.get("authorization") ?? "";
  const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const token =
    bearer || request.headers.get("x-cron-secret")?.trim() || new URL(request.url).searchParams.get("token") || "";

  if (!expected || !timingSafeEqual(digest(token), digest(expected))) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const client = db();
  if (!client) {
    return NextResponse.json({ ok: false, reason: "DATABASE_URL kosong" }, { status: 503 });
  }

  try {
    await client`select 1`;
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[keepalive]", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
