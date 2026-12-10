import { getGutenbergBook } from "@/lib/books";

export const runtime = "nodejs";

// Berkas EPUB Gutenberg disajikan same-origin: gutendex/gutenberg.org tidak
// mengirim header CORS, jadi epub.js di browser tidak bisa mengambilnya langsung.
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^\d+$/.test(id)) {
    return Response.json({ error: "ID buku tidak valid" }, { status: 400 });
  }
  const book = await getGutenbergBook(id);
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
