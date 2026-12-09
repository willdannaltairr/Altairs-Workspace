import { NextResponse } from "next/server";
import { hasSession } from "@/lib/auth/session";
import { isStorageConfigured, safeKey, signedUrl } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Mengalihkan ke URL bertanda tangan berumur 5 menit.
 *
 * Bucket tetap privat dan URL tidak pernah sampai ke log. `Cache-Control`
 * sengaja lebih pendek dari umur tanda tangan supaya peramban tidak menyimpan
 * tautan yang sudah mati.
 */
export async function GET(request: Request) {
  if (!(await hasSession())) {
    return NextResponse.json({ error: "Tidak ada sesi." }, { status: 401 });
  }

  if (!isStorageConfigured()) {
    return NextResponse.json(
      { error: "Storage belum dikonfigurasi. Isi B2_* di .env.local." },
      { status: 503 },
    );
  }

  const key = safeKey(new URL(request.url).searchParams.get("key") ?? "");
  if (!key) {
    return NextResponse.json({ error: "Parameter `key` tidak sah." }, { status: 400 });
  }

  try {
    const url = await signedUrl(key);
    // no-store: Location memuat X-Amz-Signature yang mati dalam 5 menit.
    // Menyimpannya di cache peramban hanya membuat tautan mati bisa dipakai ulang.
    return NextResponse.redirect(url, {
      status: 302,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[storage/file]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Gagal membuat tautan berkas." }, { status: 502 });
  }
}
