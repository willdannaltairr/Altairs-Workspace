import { getGutenbergBook, getIaBook } from "@/lib/books";

export const runtime = "nodejs";
export const maxDuration = 30;

// Teks penuh buku eksternal (Gutenberg/IA) untuk TextBookReader: jalur baca
// anti-gagal yang tidak bergantung pada rendering EPUB (epub.js) di klien.
function stripGutenbergHeaderFooter(text: string): string {
  let out = text;
  const startMarker = out.search(/\*\*\* START OF (THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\n/i);
  if (startMarker >= 0) {
    const nl = out.indexOf("\n", startMarker);
    if (nl >= 0) out = out.slice(nl + 1);
  }
  const endIdx = out.search(/\*\*\* END OF (THE|THIS) PROJECT GUTENBERG EBOOK/i);
  if (endIdx >= 0) out = out.slice(0, endIdx);
  return out.trim();
}

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const id = searchParams.get("id") ?? "";
  const isIa = searchParams.get("provider") === "ia";
  const validId = isIa ? /^[A-Za-z0-9_-]{3,120}$/.test(id) : /^\d+$/.test(id);
  if (!validId) {
    return Response.json({ error: "ID buku tidak valid" }, { status: 400 });
  }
  const book = isIa ? await getIaBook(id) : await getGutenbergBook(id);
  const textUrl =
    book?.textUrl ??
    (isIa ? null : `https://www.gutenberg.org/files/${id}/${id}-0.txt`);
  if (!book || !textUrl) {
    return Response.json({ error: "Teks buku tidak ditemukan" }, { status: 404 });
  }
  try {
    const upstream = await fetch(textUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
      headers: { "User-Agent": "AltairsWorkspace/0.1 (personal library)" },
    });
    if (!upstream.ok) {
      return Response.json(
        { error: `Sumber teks menjawab ${upstream.status}` },
        { status: 502 },
      );
    }
    let text = await upstream.text();
    if (text.length > 10_000_000) text = text.slice(0, 10_000_000);
    if (!isIa) text = stripGutenbergHeaderFooter(text);
    return Response.json(
      { title: book.title, text },
      { headers: { "Cache-Control": "private, max-age=3600" } },
    );
  } catch {
    return Response.json({ error: "Teks buku tidak dapat diambil" }, { status: 502 });
  }
}
