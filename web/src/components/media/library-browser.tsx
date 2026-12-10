// Komponen browser Library per jenis media (server component).
// Halaman /library/movies, /tv, /anime, /manga, /music, /books masing-masing
// hanya mencari jenisnya sendiri — tidak ada dropdown jenis yang mencampur
// hasil. Detail tetap di /library/item dan reader di /library/book.
import Link from "next/link";
import { Book, BookOpen, Film, Music, Play, Search, Sparkles, Tv } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { searchMedia, getShelf, type MediaKind, type SearchResultItem } from "@/lib/media";
import { searchGutenbergBooksDetailed, type GutenbergBook } from "@/lib/books";
import { searchMusicTracks } from "@/lib/music";
import { Panel, EmptyLine } from "@/components/dashboard/widgets";
import { BookUpload } from "@/components/media/book-upload";
import { MusicPlayer } from "@/components/media/music-player";

export function itemHref(kind: string, id: string, provider: string): string {
  const params = new URLSearchParams({ kind, id, provider });
  if (kind === "movie" || kind === "tv") params.set("type", kind);
  return `/library/item?${params}`;
}

export type ShelfLike = {
  id: string;
  type: string;
  providerId: string;
  provider: string;
  title: string;
  percent?: number | null;
};

export function shelfHref(item: ShelfLike): string {
  if (item.type === "book") {
    if (/\.(epub|pdf)$/i.test(item.providerId)) {
      const ext = item.providerId.toLowerCase().endsWith(".pdf") ? "pdf" : "epub";
      return `/library/book?key=${encodeURIComponent(item.providerId)}&title=${encodeURIComponent(item.title)}&ext=${ext}`;
    }
    return `/library/book?provider=${encodeURIComponent(item.provider)}&id=${encodeURIComponent(item.providerId)}&title=${encodeURIComponent(item.title)}`;
  }
  return itemHref(item.type, item.providerId, item.provider);
}

const SHELF_CSS = `
  .shelf-rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  .shelf-rows li { border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent); }
  .shelf-rows li:last-child { border-bottom: none; }
  .shelf-main { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-2) 0; color: var(--fg); text-decoration: none; font-size: var(--text-sm); }
  .shelf-main:hover .shelf-title { color: var(--accent); }
  .shelf-play { color: var(--accent); flex: 0 0 auto; }
  .shelf-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .shelf-type { font-size: var(--text-xs); text-transform: uppercase; }
  .shelf-pct { font-variant-numeric: tabular-nums; color: var(--muted); font-size: var(--text-xs); }
`;

const SEARCH_CSS = `
  .lib-search { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-bottom: var(--space-4); }
  .lib-q { flex: 1; min-width: 180px; }
  .lib-btn { min-height: 44px; }
  .lib-notice, .lib-hint { font-size: var(--text-sm); }
`;

const GRID_CSS = `
  .result-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
  .result-card { display: grid; gap: var(--space-1); color: var(--fg); text-decoration: none; }
  .result-card:hover .result-title { color: var(--accent); }
  .result-image { width: 100%; aspect-ratio: 2 / 3; object-fit: cover; border-radius: var(--radius-control); border: 1px solid var(--border); background: var(--surface-2); }
  .result-noimg { display: grid; place-items: center; font-size: 1.5rem; color: var(--muted); }
  .result-title { font-size: var(--text-sm); font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .result-provider { font-size: var(--text-xs); text-transform: uppercase; }
  @media (min-width: 640px) { .result-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  @media (min-width: 1024px) { .result-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); } }
`;

const HEAD_CSS = `
  .daily-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
  .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
  .lib-sub { font-size: var(--text-sm); max-width: 56ch; margin-top: var(--space-2); }
`;

export async function ContinuingPanel({ items }: { items: ShelfLike[] }) {
  const t = await getTranslations("media");
  return (
    <Panel title={t("continue")}>
      {items.length === 0 ? (
        <EmptyLine>{t("noContinue")}</EmptyLine>
      ) : (
        <ul className="shelf-rows">
          {items.map((item) => (
            <li key={item.id}>
              <Link href={shelfHref(item)} className="shelf-main">
                <Play size={14} aria-hidden="true" className="shelf-play" />
                <span className="shelf-title">{item.title}</span>
                <span className="muted shelf-type">{item.type}</span>
                {item.percent != null ? <span className="shelf-pct">{Math.round(item.percent)}%</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <style>{SHELF_CSS}</style>
    </Panel>
  );
}

export async function SearchForm({ action, q }: { action: string; q: string }) {
  const t = await getTranslations("media");
  return (
    <>
      <form className="lib-search" action={action} method="get" role="search">
        <input name="q" className="field lib-q" defaultValue={q} placeholder={t("searchPlaceholder")} aria-label={t("searchPlaceholder")} />
        <button type="submit" className="btn btn-primary lib-btn">
          <Search size={14} aria-hidden="true" /> {t("search")}
        </button>
      </form>
      <style>{SEARCH_CSS}</style>
    </>
  );
}

export function MediaResultGrid({ kind, items }: { kind: MediaKind; items: SearchResultItem[] }) {
  return (
    <>
      <ul className="result-grid">
        {items.map((item) => (
          <li key={`${item.provider}-${item.id}`}>
            <Link href={itemHref(kind, item.id, item.provider)} className="result-card">
              {item.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.image} alt="" className="result-image" loading="lazy" />
              ) : (
                <span className="result-image result-noimg" aria-hidden="true">▶</span>
              )}
              <span className="result-title">{item.title}</span>
              <span className="muted result-provider">{item.provider}</span>
            </Link>
          </li>
        ))}
      </ul>
      <style>{GRID_CSS}</style>
    </>
  );
}

export function BookResultGrid({ books }: { books: GutenbergBook[] }) {
  return (
    <>
      <ul className="result-grid">
        {books.map((b) => (
          <li key={`${b.provider}-${b.id}`}>
            <Link href={`/library/book?provider=${b.provider}&id=${b.id}&title=${encodeURIComponent(b.title)}`} className="result-card">
              {b.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={b.image} alt="" className="result-image" loading="lazy" />
              ) : (
                <span className="result-image result-noimg" aria-hidden="true">▶</span>
              )}
              <span className="result-title">{b.title}</span>
              <span className="muted result-provider">{b.author ?? b.provider}</span>
            </Link>
          </li>
        ))}
      </ul>
      <style>{GRID_CSS}</style>
    </>
  );
}

async function TypeHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  const t = await getTranslations("media");
  return (
    <header className="daily-head">
      <div>
        <p className="eyebrow">Media OS</p>
        <h1 className="daily-title">{title}</h1>
        <p className="muted lib-sub">{t("sub")}</p>
      </div>
      {children}
      <style>{HEAD_CSS}</style>
    </header>
  );
}

export async function MediaTypeBrowser({
  kind,
  action,
  q,
  title,
}: {
  kind: MediaKind;
  action: string;
  q: string;
  title: string;
}) {
  const t = await getTranslations("media");
  const [searchRes, shelfRes] = await Promise.all([
    q ? searchMedia(kind, q) : Promise.resolve(null),
    getShelf(),
  ]);
  const shelf = shelfRes.state === "ready" ? shelfRes.data : [];
  const continuing = shelf.filter((s) => s.status === "in_progress" && s.type === kind);

  return (
    <>
      <TypeHeader title={title} />
      <ContinuingPanel items={continuing} />
      <Panel title={t("searchTitle")}>
        <SearchForm action={action} q={q} />
        {searchRes && !searchRes.configured ? (
          <p className="lib-notice muted" role="status">{searchRes.error}</p>
        ) : searchRes && searchRes.configured && searchRes.data.length === 0 ? (
          <EmptyLine>{t("noResults")}</EmptyLine>
        ) : searchRes && searchRes.configured ? (
          <MediaResultGrid kind={kind} items={searchRes.data} />
        ) : (
          <p className="muted lib-hint">{t("searchHint")}</p>
        )}
      </Panel>
    </>
  );
}

export async function MusicBrowser({ q, title }: { q: string; title: string }) {
  const t = await getTranslations("media");
  const tracks = await searchMusicTracks(q);
  return (
    <>
      <TypeHeader title={title} />
      <Panel title={t("searchTitle")}>
        <SearchForm action="/library/music" q={q} />
        {tracks && tracks.length > 0 ? (
          <>
            <p className="eyebrow music-panel-label">{q ? t("searchTitle") : t("musicTrending")}</p>
            <MusicPlayer tracks={tracks} />
          </>
        ) : (
          <EmptyLine>{t("noResults")}</EmptyLine>
        )}
      </Panel>
    </>
  );
}

export async function BooksBrowser({ q, title }: { q: string; title: string }) {
  const t = await getTranslations("media");
  const [bookRes, shelfRes] = await Promise.all([searchGutenbergBooksDetailed(q), getShelf()]);
  const shelf = shelfRes.state === "ready" ? shelfRes.data : [];
  const continuing = shelf.filter((s) => s.status === "in_progress" && s.type === "book");
  const ownBooks = shelf.filter((s) => s.type === "book");
  const books = bookRes.books;

  return (
    <>
      <TypeHeader title={title}>
        <BookUpload />
      </TypeHeader>
      <ContinuingPanel items={continuing} />
      <Panel title={t("searchTitle")}>
        <SearchForm action="/library/books" q={q} />
        {books.length > 0 ? (
          <BookResultGrid books={books} />
        ) : q ? (
          <EmptyLine>{bookRes.error ?? t("noResults")}</EmptyLine>
        ) : (
          <p className="muted lib-hint">{t("searchHint")}</p>
        )}
      </Panel>
      <Panel title={t("ownBooks")}>
        {ownBooks.length === 0 ? (
          <EmptyLine>{t("noOwnBooks")}</EmptyLine>
        ) : (
          <ul className="shelf-rows">
            {ownBooks.map((item) => (
              <li key={item.id}>
                <Link href={shelfHref(item)} className="shelf-main">
                  <span className="shelf-title">{item.title}</span>
                  <span className="muted shelf-type">
                    {/\.(epub|pdf)$/i.test(item.providerId)
                      ? item.providerId.toLowerCase().endsWith(".pdf")
                        ? "pdf"
                        : "epub"
                      : item.provider}
                  </span>
                  {item.percent != null ? <span className="shelf-pct">{Math.round(item.percent)}%</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <style>{SHELF_CSS}</style>
      </Panel>
    </>
  );
}

export async function LibraryTypeCards() {
  const t = await getTranslations("media");
  const cards = [
    { href: "/library/movies", label: t("movies"), Icon: Film },
    { href: "/library/tv", label: t("tv"), Icon: Tv },
    { href: "/library/anime", label: t("anime"), Icon: Sparkles },
    { href: "/library/manga", label: t("manga"), Icon: BookOpen },
    { href: "/library/music", label: t("music"), Icon: Music },
    { href: "/library/books", label: t("books"), Icon: Book },
  ];
  return (
    <>
      <div className="type-grid">
        {cards.map(({ href, label, Icon }) => (
          <Link key={href} href={href} className="type-card">
            <Icon size={22} aria-hidden="true" className="type-icon" />
            <span className="type-label">{label}</span>
          </Link>
        ))}
      </div>
      <style>{`
        .type-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
        .type-card { display: grid; gap: var(--space-2); padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface-2); color: var(--fg); text-decoration: none; }
        .type-card:hover { border-color: var(--accent); }
        .type-card:hover .type-label { color: var(--accent); }
        .type-icon { color: var(--accent); }
        .type-label { font-size: var(--text-sm); font-weight: 600; }
        @media (min-width: 640px) { .type-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
        @media (min-width: 1024px) { .type-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); } }
      `}</style>
    </>
  );
}
