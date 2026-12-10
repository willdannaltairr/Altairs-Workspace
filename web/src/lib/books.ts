// Buku domain publik dari Gutendex (Project Gutenberg), gratis tanpa kunci.
// Dipakai hanya di server; berkas EPUB-nya disajikan lewat route
// /api/books/file supaya reader epub.js tidak terhalang CORS.
export type GutenbergBook = {
  id: string;
  provider: "gutenberg" | "ia";
  title: string;
  author: string | null;
  image: string | null;
  epubUrl: string | null;
  textUrl: string | null;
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
  const textKey =
    "text/plain; charset=utf-8" in formats
      ? "text/plain; charset=utf-8"
      : Object.keys(formats).find((k) => k.startsWith("text/plain"));
  const textUrl = textKey ? str(formats[textKey]) || null : null;
  return {
    id,
    provider: "gutenberg",
    title: str(r.title) || "—",
    author,
    image: str(formats["image/jpeg"]) || null,
    epubUrl,
    textUrl,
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

export async function searchGutenbergBooksDetailed(q: string): Promise<{
  books: GutenbergBook[];
  error: string | null;
}> {
  const query = q.trim();
  // Tanpa kata kunci tampilkan daftar default Gutendex, bukan halaman kosong:
  // pengguna membuka kategori buku harus langsung melihat buku.
  const path = query ? `/books/?search=${encodeURIComponent(query)}` : "/books/";
  // Pencarian berkata kunci: satu percobaan Gutendex cukup — bila gagal atau
  // kosong, langsung fallback ke Open Library/IA (lebih hemat waktu fungsi).
  const gut = query ? await gutendexAttempt(path) : await gutendexGetDetailed(path);
  const rows = Array.isArray((gut.data as { results?: RawBook[] })?.results)
    ? ((gut.data as { results: RawBook[] }).results)
    : [];
  const books = rows
    .map(mapBook)
    .filter((b): b is GutenbergBook => b !== null && b.epubUrl !== null);
  if (books.length > 0) return { books, error: null };
  const iaBooks = await searchIaBooks(query);
  if (iaBooks.length > 0) return { books: iaBooks, error: null };
  return { books: [], error: gut.error };
}

export async function searchGutenbergBooks(q: string): Promise<GutenbergBook[]> {
  return (await searchGutenbergBooksDetailed(q)).books;
}

export async function getGutenbergBook(id: string): Promise<GutenbergBook | null> {
  if (!/^\d+$/.test(id)) return null;
  // Endpoint single-book Gutendex kadang >19 dtk (timeout 10 dtk di gutendexAttempt).
  // Jalankan paralel: metadata Gutendex satu percobaan + probe pola EPUB langsung
  // Gutenberg (terverifikasi cepat, Range 206 berheader PK/ZIP). Mana pun yang
  // berhasil duluan dipakai — metadata dari Gutendex bila sempat, EPUB dari pola
  // langsung bila Gutendex lambat/gagal.
  const [epubUrlDirect, gut] = await Promise.all([
    resolveDirectEpubUrl(id),
    gutendexAttempt(`/books/${id}`),
  ]);
  const book = gut.data ? mapBook(gut.data as RawBook) : null;
  if (book?.epubUrl) return book;
  if (!epubUrlDirect) return book;
  return {
    ...(book ?? {
      id,
      provider: "gutenberg" as const,
      title: "",
      author: null,
      image: null,
      textUrl: `https://www.gutenberg.org/files/${id}/${id}-0.txt`,
    }),
    epubUrl: epubUrlDirect,
  };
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

// ---- Sumber cadangan: Open Library (pencarian) + Internet Archive (berkas EPUB) ----
// Dipakai hanya bila Gutendex gagal/kosong. Berkas EPUB dipilih yang publik dan
// tidak terenkripsi (nama *_encrypted adalah LCP/DRM — epub.js tidak bisa membacanya).

type IaFile = { name?: unknown; private?: unknown };
type IaMetadata = {
  metadata?: { title?: unknown; creator?: unknown };
  files?: IaFile[];
};
type IaSearchDoc = {
  title?: unknown;
  author_name?: unknown;
  ia?: unknown;
  cover_i?: unknown;
};

async function fetchJsonOrNull(url: string, timeoutMs: number): Promise<unknown | null> {
  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: "application/json", "User-Agent": "AltairsWorkspace/0.1 (personal library)" },
    });
    if (!res.ok) return null;
    return (await res.json().catch(() => null)) as unknown;
  } catch {
    return null;
  }
}

function isIaPrivateFile(f: IaFile): boolean {
  return f.private === true || f.private === "true";
}

export async function getIaBook(
  id: string,
  hint?: { title?: string; author?: string | null; coverI?: number | null },
): Promise<GutenbergBook | null> {
  if (!/^[A-Za-z0-9_-]{3,120}$/.test(id)) return null;
  const body = (await fetchJsonOrNull(
    `https://archive.org/metadata/${encodeURIComponent(id)}`,
    12_000,
  )) as IaMetadata | null;
  if (!body) return null;
  const files = (body.files ?? []).filter(
    (f): f is IaFile => typeof f?.name === "string" && f.name.toLowerCase().endsWith(".epub"),
  );
  const allFiles = body.files ?? [];
  const preferred = files.find((f) => f.name === `${id}.epub`);
  const file = [preferred, ...files].find(
    (f) => f && !isIaPrivateFile(f) && !String(f.name).includes("_encrypted"),
  );
  if (!file || typeof file.name !== "string") return null;
  const metaTitle = typeof body.metadata?.title === "string" ? body.metadata.title : "";
  const metaAuthor =
    typeof body.metadata?.creator === "string" ? body.metadata.creator : null;
  const textFile = allFiles.find(
    (f) => typeof f?.name === "string" && f.name === `${id}_djvu.txt` && !isIaPrivateFile(f),
  );
  const textUrl =
    typeof textFile?.name === "string"
      ? `https://archive.org/download/${encodeURIComponent(id)}/${encodeURIComponent(textFile.name)}`
      : null;
  return {
    id,
    provider: "ia",
    title: metaTitle || hint?.title || id,
    author: metaAuthor || hint?.author || null,
    image: hint?.coverI
      ? `https://covers.openlibrary.org/b/ia/${encodeURIComponent(id)}-M.jpg`
      : `https://archive.org/services/img/${encodeURIComponent(id)}`,
    epubUrl: `https://archive.org/download/${encodeURIComponent(id)}/${encodeURIComponent(file.name)}`,
    textUrl,
  };
}

export async function searchIaBooks(q: string): Promise<GutenbergBook[]> {
  const query = q.trim();
  if (!query) return [];
  const body = (await fetchJsonOrNull(
    `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=20&fields=key,title,author_name,ia,cover_i`,
    12_000,
  )) as { docs?: IaSearchDoc[] } | null;
  const docs = (body?.docs ?? [])
    .filter((d) => Array.isArray(d.ia) && d.ia.length > 0)
    .slice(0, 6);
  const books = await Promise.all(
    docs.map(async (d) => {
      const iaId = String((d.ia as unknown[])[0]);
      const authorNames = Array.isArray(d.author_name)
        ? (d.author_name as unknown[]).map((a) => str(a)).filter(Boolean).join(", ")
        : "";
      return getIaBook(iaId, {
        title: str(d.title) || undefined,
        author: authorNames || null,
        coverI: typeof d.cover_i === "number" ? d.cover_i : null,
      });
    }),
  );
  return books.filter((b): b is GutenbergBook => b !== null && b.epubUrl !== null);
}
