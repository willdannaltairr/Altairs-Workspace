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
  const epubKey =
    "application/epub+zip" in formats
      ? "application/epub+zip"
      : Object.keys(formats).find((k) => k.includes("epub"));
  const epubUrl = epubKey ? str(formats[epubKey]) || null : null;
  const author = (r.authors ?? []).map((a) => str(a.name)).filter(Boolean).join(", ") || null;
  return {
    id,
    title: str(r.title) || "—",
    author,
    image: str(formats["image/jpeg"]) || null,
    epubUrl,
  };
}

type GutendexData = RawBook | { results?: RawBook[] } | null;

async function gutendexAttempt(
  path: string,
): Promise<{ data: GutendexData; error: string | null }> {
  try {
    const res = await fetch(`https://gutendex.com${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
      headers: { Accept: "application/json", "User-Agent": "AltairsWorkspace/0.1 (personal library)" },
    });
    if (!res.ok) return { data: null, error: `Gutendex menjawab ${res.status}` };
    return { data: (await res.json().catch(() => null)) as GutendexData, error: null };
  } catch {
    return { data: null, error: "Gutendex tidak dapat dihubungi" };
  }
}

async function gutendexGetDetailed(
  path: string,
): Promise<{ data: GutendexData; error: string | null }> {
  const first = await gutendexAttempt(path);
  if (first.data || !first.error) return first;
  return gutendexAttempt(path);
}

async function gutendexGet(path: string): Promise<GutendexData> {
  return (await gutendexGetDetailed(path)).data;
}

export async function searchGutenbergBooksDetailed(q: string): Promise<{
  books: GutenbergBook[];
  error: string | null;
}> {
  const query = q.trim();
  // Tanpa kata kunci tampilkan daftar default Gutendex, bukan halaman kosong:
  // pengguna membuka kategori buku harus langsung melihat buku.
  const path = query ? `/books/?search=${encodeURIComponent(query)}` : "/books/";
  const { data, error } = await gutendexGetDetailed(path);
  const rows = Array.isArray((data as { results?: RawBook[] })?.results)
    ? ((data as { results: RawBook[] }).results)
    : [];
  const books = rows
    .map(mapBook)
    .filter((b): b is GutenbergBook => b !== null && b.epubUrl !== null);
  return { books, error: books.length === 0 ? error : null };
}

export async function searchGutenbergBooks(q: string): Promise<GutenbergBook[]> {
  return (await searchGutenbergBooksDetailed(q)).books;
}

export async function getGutenbergBook(id: string): Promise<GutenbergBook | null> {
  if (!/^\d+$/.test(id)) return null;
  const data = await gutendexGet(`/books/${id}`);
  const book = data ? mapBook(data as RawBook) : null;
  if (book?.epubUrl) return book;
  // Endpoint single-book Gutendex kadang >19 dtk (timeout kami 10 dtk/percobaan),
  // sehingga buku bisa tampak "tidak ditemukan". Pola EPUB langsung Gutenberg
  // untuk id numerik terverifikasi cepat (jawaban Range 206 berheader PK/ZIP).
  const epubUrl = await resolveDirectEpubUrl(id);
  if (!epubUrl) return book;
  return { ...(book ?? { id, title: "", author: null, image: null }), epubUrl };
}

const directEpubCache = new Map<string, string>();

async function resolveDirectEpubUrl(id: string): Promise<string | null> {
  const cached = directEpubCache.get(id);
  if (cached) return cached;
  const candidates = [
    `https://www.gutenberg.org/ebooks/${id}.epub3.images`,
    `https://www.gutenberg.org/cache/epub/${id}/pg${id}.epub`,
    `https://www.gutenberg.org/ebooks/${id}.epub.noimages`,
  ];
  for (const url of candidates) {
    try {
      const res = await fetch(url, {
        headers: { Range: "bytes=0-3" },
        signal: AbortSignal.timeout(10_000),
      });
      if ((res.status === 200 || res.status === 206) && res.body) {
        const reader = res.body.getReader();
        const first = await reader.read();
        const head = first.value
          ? Buffer.from(first.value.subarray(0, 2)).toString("latin1")
          : "";
        await reader.cancel().catch(() => undefined);
        if (head === "PK") {
          directEpubCache.set(id, url);
          return url;
        }
      }
    } catch {
      // Kandidat berikutnya dicoba.
    }
  }
  return null;
}
