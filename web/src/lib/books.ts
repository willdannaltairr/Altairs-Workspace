// Buku domain publik dari Gutendex (Project Gutenberg), gratis tanpa kunci.
// Dipakai hanya di server; berkas EPUB-nya disajikan lewat route
// /api/books/file supaya reader epub.js tidak terhalang CORS.
export type GutenbergBook = {
  id: string;
  title: string;
  author: string | null;
  image: string | null;
  epubUrl: string | null;
};

type RawBook = {
  id?: unknown;
  title?: unknown;
  authors?: Array<{ name?: unknown }>;
  formats?: Record<string, unknown>;
};

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function mapBook(r: RawBook): GutenbergBook | null {
  const id = typeof r.id === "number" ? String(r.id) : str(r.id);
  if (!/^\d+$/.test(id)) return null;
  const formats = r.formats ?? {};
  const epubUrl =
    str(formats["application/epub+zip"]) || str(formats["application/epub+xml"]) || null;
  const author = (r.authors ?? []).map((a) => str(a.name)).filter(Boolean).join(", ") || null;
  return {
    id,
    title: str(r.title) || "—",
    author,
    image: str(formats["image/jpeg"]) || null,
    epubUrl,
  };
}

async function gutendexGet(path: string): Promise<RawBook | { results?: RawBook[] } | null> {
  try {
    const res = await fetch(`https://gutendex.com${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    return (await res.json().catch(() => null)) as RawBook | { results?: RawBook[] } | null;
  } catch {
    return null;
  }
}

export async function searchGutenbergBooks(q: string): Promise<GutenbergBook[]> {
  const query = q.trim();
  if (!query) return [];
  const data = await gutendexGet(`/books/?search=${encodeURIComponent(query)}`);
  const rows = Array.isArray((data as { results?: RawBook[] })?.results)
    ? ((data as { results: RawBook[] }).results)
    : [];
  return rows
    .map(mapBook)
    .filter((b): b is GutenbergBook => b !== null && b.epubUrl !== null);
}

export async function getGutenbergBook(id: string): Promise<GutenbergBook | null> {
  if (!/^\d+$/.test(id)) return null;
  const data = await gutendexGet(`/books/${id}`);
  if (!data) return null;
  return mapBook(data as RawBook);
}
