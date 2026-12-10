import { getGutenbergBook, getIaBook } from "@/lib/books";

export const runtime = "nodejs";

// Berkas EPUB Gutenberg disajikan same-origin: gutendex/gutenberg.org tidak
// mengirim header CORS, jadi epub.js di browser tidak bisa mengambilnya langsung.
export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const id = searchParams.get("id") ?? "";
  const isIa = searchParams.get("provider") === "ia";
  const validId = isIa ? /^[A-Za-z0-9_-]{3,120}$/.test(id) : /^\d+$/.test(id);
  if (!validId) {
    return Response.json({ error: "ID buku tidak valid" }, { status: 400 });
  }
  const book = isIa ? await getIaBook(id) : await getGutenbergBook(id);
  if (!book?.epubUrl) {
    return Response.json({ error: "Buku tidak ditemukan" }, { status: 404 });
  }
  try {
    const upstream = await fetch(book.epubUrl, { signal: AbortSignal.timeout(60_000) });
    if (!upstream.ok || !upstream.body) {
      return Response.json({ error: `Sumber menjawab ${upstream.status}` }, { status: 502 });
    }
    return new Response(upstream.body, {
      headers: {
        "Content-Type": "application/epub+zip",
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch {
    return Response.json({ error: "Gagal mengambil berkas buku" }, { status: 502 });
  }
}
