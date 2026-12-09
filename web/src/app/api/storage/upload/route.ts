import { NextResponse } from "next/server";
import { hasSession } from "@/lib/auth/session";
import {
  isStorageConfigured,
  MAX_UPLOAD_BYTES,
  StorageError,
  uploadImage,
} from "@/lib/storage";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Berkas 4 MiB + ruang untuk boundary multipart. */
const MAX_BODY_BYTES = MAX_UPLOAD_BYTES + 256 * 1024;

/**
 * Menerima satu gambar dan menyimpannya ke B2 sebagai WebP + thumbnail.
 *
 * Route ini sengaja tidak menyentuh database: penyambungan ke catatan
 * (`note_attachments`) atau showcase dikerjakan pemanggilnya.
 */
export async function POST(request: Request) {
  // Proxy sudah menjaga semua path privat; pemeriksaan ini lapis kedua supaya
  // pemanggil API mendapat 401 JSON, bukan halaman login hasil pengalihan.
  if (!(await hasSession())) {
    return NextResponse.json({ error: "Tidak ada sesi." }, { status: 401 });
  }

  if (!isStorageConfigured()) {
    return NextResponse.json(
      { error: "Storage belum dikonfigurasi. Isi B2_* di .env.local." },
      { status: 503 },
    );
  }

  // Content-Length diperiksa lebih dulu agar badan raksasa tidak pernah dibuffer.
  // Tanpa header itu (body chunked), formData() akan membaca sampai habis lebih
  // dulu — jadi permintaan seperti itu ditolak, bukan dibiarkan lewat.
  const rawLength = request.headers.get("content-length");
  const declared = Number(rawLength ?? "0");
  if (!rawLength || !Number.isFinite(declared) || declared <= 0) {
    return NextResponse.json(
      { error: "Permintaan harus menyertakan Content-Length." },
      { status: 411 },
    );
  }
  if (declared > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Berkas terlalu besar (maksimum 4 MB)." }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Badan permintaan bukan multipart yang sah." },
      { status: 400 },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Field `file` tidak ada." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.byteLength === 0) {
    return NextResponse.json({ error: "Berkas kosong." }, { status: 400 });
  }
  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "Berkas terlalu besar (maksimum 4 MB)." }, { status: 413 });
  }

  try {
    const result = await uploadImage(buffer, file.type);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof StorageError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[storage/upload]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Gagal menyimpan berkas ke storage." }, { status: 502 });
  }
}
