import { NextResponse } from "next/server";
import { hasSession } from "@/lib/auth/session";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * Fallback dikte Fase 3: berkas audio (chunk ±60 detik dari klien) dikirim ke
 * endpoint transkripsi OpenAI-compatible yang dikonfigurasi. Tanpa key AI,
 * endpoint ini jujur menolak dengan 503 — jalur Web Speech API tetap jalan.
 * (Key terenkripsi per-setting adalah pekerjaan Fase 6.)
 */
export async function POST(request: Request) {
  if (!(await hasSession())) {
    return NextResponse.json({ error: "Tidak ada sesi." }, { status: 401 });
  }
  const baseUrl = process.env.AI_BASE_URL;
  const apiKey = process.env.AI_API_KEY;
  if (!baseUrl || !apiKey) {
    return NextResponse.json(
      { error: "Transkripsi server belum dikonfigurasi (AI_BASE_URL/AI_API_KEY kosong). Pakai dikte browser." },
      { status: 503 },
    );
  }

  let file: File | null = null;
  try {
    const form = await request.formData();
    const value = form.get("audio");
    file = value instanceof File ? value : null;
  } catch {
    return NextResponse.json({ error: "Badan permintaan bukan multipart yang sah." }, { status: 400 });
  }
  if (!file || file.size === 0) {
    return NextResponse.json({ error: "Audio kosong." }, { status: 400 });
  }
  if (file.size > 8 * 1024 * 1024) {
    return NextResponse.json({ error: "Berkas terlalu besar (maksimum 8 MB)." }, { status: 413 });
  }

  try {
    const upstream = new FormData();
    upstream.set("file", file, file.name || "audio.webm");
    upstream.set("model", process.env.AI_MODEL || "gemini-2.5-flash");
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: upstream,
    });
    if (!response.ok) {
      return NextResponse.json({ error: `Transkripsi gagal (${response.status}).` }, { status: 502 });
    }
    const data = (await response.json()) as { text?: string };
    return NextResponse.json({ text: data.text ?? "" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Tidak bisa menghubungi layanan transkripsi." }, { status: 502 });
  }
}
