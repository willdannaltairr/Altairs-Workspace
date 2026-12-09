import { NextResponse } from "next/server";
import { hasSession } from "@/lib/auth/session";
import { isStorageConfigured, putObject, safeKey } from "@/lib/storage";

export const runtime = "nodejs";
export const maxDuration = 30;
export const dynamic = "force-dynamic";

/**
 * Unggah EPUB/PDF milik sendiri ke B2 (prefiks books/). Berkas besar di luar
 * batas body serverless perlu presigned PUT langsung — di luar cakupan fase ini.
 */
const MAX_BOOK_BYTES = 4 * 1024 * 1024;
const ALLOWED: Record<string, string> = {
  "application/epub+zip": "epub",
  "application/pdf": "pdf",
};

export async function POST(request: Request) {
  if (!(await hasSession())) {
    return NextResponse.json({ error: "Tidak ada sesi." }, { status: 401 });
  }
  if (!isStorageConfigured()) {
    return NextResponse.json({ error: "Storage belum dikonfigurasi. Isi B2_* di .env.local." }, { status: 503 });
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (!request.headers.get("content-length") || declared <= 0 || declared > MAX_BOOK_BYTES + 256 * 1024) {
    return NextResponse.json({ error: "Berkas terlalu besar (maksimum 4 MB)." }, { status: 413 });
  }

  let file: File | null = null;
  try {
    const form = await request.formData();
    const value = form.get("file");
    file = value instanceof File ? value : null;
  } catch {
    return NextResponse.json({ error: "Badan permintaan bukan multipart yang sah." }, { status: 400 });
  }
  if (!file) return NextResponse.json({ error: "Field `file` tidak ada." }, { status: 400 });

  const ext = ALLOWED[file.type];
  if (!ext) {
    return NextResponse.json({ error: "Hanya EPUB atau PDF yang diterima." }, { status: 415 });
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_BOOK_BYTES) {
    return NextResponse.json({ error: "Berkas kosong atau terlalu besar (maksimum 4 MB)." }, { status: 413 });
  }

  const key = safeKey(`books/${crypto.randomUUID()}.${ext}`);
  if (!key) return NextResponse.json({ error: "Kunci berkas tidak sah." }, { status: 500 });

  try {
    await putObject(key, buffer, file.type);
    return NextResponse.json({ key, ext, bytes: buffer.byteLength, name: file.name }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan berkas ke storage." }, { status: 502 });
  }
}
