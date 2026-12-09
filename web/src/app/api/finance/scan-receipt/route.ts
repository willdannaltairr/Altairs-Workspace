import { NextResponse } from "next/server";
import { hasSession } from "@/lib/auth/session";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * Scan struk (Fase 5): gambar dikirim dari browser, di-OCR di memori lewat
 * model vision OpenAI-compatible, lalu **dibuang** — yang kembali hanya
 * JSON terstruktur untuk formulir review. Gambar tidak pernah ditulis ke
 * storage/database mana pun di jalur ini.
 */
const PROMPT = `Baca struk belanja ini. Balas HANYA JSON valid dengan kunci:
{"merchant": string|null, "date": "YYYY-MM-DD"|null, "total": number|null, "items": [{"name": string, "price": number}]}
total adalah TOTAL BAYAR akhir dalam rupiah (angka tanpa pemisah ribuan). Tanpa penjelasan tambahan.`;

type ReceiptJson = {
  merchant: string | null;
  date: string | null;
  total: number | null;
  items: Array<{ name: string; price: number }>;
};

export async function POST(request: Request) {
  if (!(await hasSession())) {
    return NextResponse.json({ error: "Tidak ada sesi." }, { status: 401 });
  }
  const baseUrl = process.env.AI_BASE_URL;
  const apiKey = process.env.AI_API_KEY;
  if (!baseUrl || !apiKey) {
    return NextResponse.json(
      { error: "OCR struk belum dikonfigurasi (AI_BASE_URL/AI_API_KEY kosong). Isi transaksi manual." },
      { status: 503 },
    );
  }

  let file: File | null = null;
  try {
    const form = await request.formData();
    const value = form.get("image");
    file = value instanceof File ? value : null;
  } catch {
    return NextResponse.json({ error: "Badan permintaan bukan multipart yang sah." }, { status: 400 });
  }
  if (!file || file.size === 0) return NextResponse.json({ error: "Gambar kosong." }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: "Gambar terlalu besar (maksimum 4 MB)." }, { status: 413 });
  if (!file.type.startsWith("image/")) return NextResponse.json({ error: "Hanya gambar yang diterima." }, { status: 415 });

  const buffer = Buffer.from(await file.arrayBuffer());
  const dataUrl = `data:${file.type};base64,${buffer.toString("base64")}`;

  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.AI_MODEL || "gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: PROMPT },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
        temperature: 0,
      }),
      signal: AbortSignal.timeout(50_000),
    });
    if (!response.ok) {
      return NextResponse.json({ error: `Layanan AI menjawab ${response.status}.` }, { status: 502 });
    }
    const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = data.choices?.[0]?.message?.content ?? "";
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: "Hasil OCR tidak terbaca. Coba foto lebih jelas." }, { status: 502 });
    }
    const parsed = JSON.parse(jsonMatch[0]) as ReceiptJson;
    return NextResponse.json(
      {
        merchant: parsed.merchant ?? null,
        date: parsed.date ?? null,
        total: typeof parsed.total === "number" ? parsed.total : null,
        items: Array.isArray(parsed.items) ? parsed.items.slice(0, 30) : [],
        note: "Gambar asli tidak disimpan — hanya hasil ekstraksi ini yang dipakai.",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "Tidak bisa menghubungi layanan AI." }, { status: 502 });
  }
}
