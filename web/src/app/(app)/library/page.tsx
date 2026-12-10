import Link from "next/link";
import { Play, Search } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { searchMedia, getShelf, type MediaKind } from "@/lib/media";
import { Panel, EmptyLine } from "@/components/dashboard/widgets";
import { BookUpload } from "@/components/media/book-upload";
import { MusicPlayer } from "@/components/media/music-player";
import { searchMusicTracks } from "@/lib/music";
import { searchGutenbergBooksDetailed } from "@/lib/books";

export const metadata = { title: "Library" };
export const dynamic = "force-dynamic";
// Pencarian bisa menunggu TMDB + database; beri fungsi waktu lebih dari default.
export const maxDuration = 30;

const KINDS: MediaKind[] = ["anime", "manga", "movie", "tv"];

function itemHref(kind: string, id: string, provider: string): string {
  const params = new URLSearchParams({ kind, id, provider });
  if (kind === "movie" || kind === "tv") params.set("type", kind);
  return `/library/item?${params}`;
}

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; kind?: string }>;
}) {
  const nav = await getTranslations("nav");
  const t = await getTranslations("media");
  const params = await searchParams;
  const isMusic = params.kind === "music";
  const isBook = params.kind === "book";
  const kind: MediaKind = !isMusic && !isBook && (KINDS as string[]).includes(params.kind ?? "") ? (params.kind as MediaKind) : "anime";
  const q = (params.q ?? "").trim();

  const shelfPromise = getShelf();
  const [searchRes, musicTracks, bookRes, shelfRes] = await Promise.all([
    q && !isMusic && !isBook ? searchMedia(kind, q) : Promise.resolve(null),
    isMusic ? searchMusicTracks(q) : Promise.resolve(null),
    isBook ? searchGutenbergBooksDetailed(q) : Promise.resolve({ books: [], error: null }),
    shelfPromise,
  ]);
  const shelf = shelfRes.state === "ready" ? shelfRes.data : [];
  const books = bookRes.books;
  const booksError = bookRes.error;
  const continuing = shelf.filter((s) => s.status === "in_progress");
  const ownBooks = shelf.filter((s) => s.type === "book");

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Media OS</p>
          <h1 className="daily-title">{nav("library")}</h1>
          <p className="muted lib-sub">{t("sub")}</p>
        </div>
        <BookUpload />
        <style>{`
          .daily-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
          .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
          .lib-sub { font-size: var(--text-sm); max-width: 56ch; margin-top: var(--space-2); }
        `}</style>
      </header>

      <Panel title={t("continue")}>
        {continuing.length === 0 ? (
          <EmptyLine>{t("noContinue")}</EmptyLine>
        ) : (
          <ul className="shelf-rows">
            {continuing.map((item) => (
              <li key={item.id}>
                <Link href={item.type === "book" ? `/library/book?key=${encodeURIComponent(item.providerId)}&title=${encodeURIComponent(item.title)}&ext=${item.providerId.endsWith(".pdf") ? "pdf" : "epub"}` : itemHref(item.type, item.providerId, item.provider)} className="shelf-main">
                  <Play size={14} aria-hidden="true" className="shelf-play" />
                  <span className="shelf-title">{item.title}</span>
                  <span className="muted shelf-type">{item.type}</span>
                  {item.percent != null ? <span className="shelf-pct">{Math.round(item.percent)}%</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <style>{`
          .shelf-rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
          .shelf-rows li { border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent); }
          .shelf-rows li:last-child { border-bottom: none; }
          .shelf-main { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-2) 0; color: var(--fg); text-decoration: none; font-size: var(--text-sm); }
          .shelf-main:hover .shelf-title { color: var(--accent); }
          .shelf-play { color: var(--accent); flex: 0 0 auto; }
          .shelf-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .shelf-type { font-size: var(--text-xs); text-transform: uppercase; }
          .shelf-pct { font-variant-numeric: tabular-nums; color: var(--muted); font-size: var(--text-xs); }
        `}</style>
      </Panel>

      <Panel title={t("searchTitle")}>
        <form className="lib-search" action="/library" method="get" role="search">
          <select name="kind" className="field lib-kind" defaultValue={isMusic ? "music" : isBook ? "book" : kind} aria-label={t("kind")}>
            {KINDS.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
            <option value="music">{t("music")}</option>
            <option value="book">book</option>
          </select>
          <input name="q" className="field lib-q" defaultValue={q} placeholder={t("searchPlaceholder")} aria-label={t("searchPlaceholder")} />
          <button type="submit" className="btn btn-primary lib-btn">
            <Search size={14} aria-hidden="true" /> {t("search")}
          </button>
        </form>

        {isBook ? (
          books.length > 0 ? (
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
                    <span className="muted result-provider">{b.author ?? "gutenberg"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : q ? (
            <EmptyLine>{booksError ?? t("noResults")}</EmptyLine>
          ) : (
            <p className="muted lib-hint">{t("searchHint")}</p>
          )
        ) : isMusic ? (
          musicTracks && musicTracks.length > 0 ? (
            <>
              <p className="eyebrow music-panel-label">{q ? t("searchTitle") : t("musicTrending")}</p>
              <MusicPlayer tracks={musicTracks} />
            </>
          ) : (
            <EmptyLine>{t("noResults")}</EmptyLine>
          )
        ) : searchRes && !searchRes.configured ? (
          <p className="lib-notice muted" role="status">{searchRes.error}</p>
        ) : searchRes && searchRes.configured && searchRes.data.length === 0 ? (
          <EmptyLine>{t("noResults")}</EmptyLine>
        ) : searchRes && searchRes.configured ? (
          <ul className="result-grid">
            {searchRes.data.map((item) => (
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
        ) : (
          <p className="muted lib-hint">{t("searchHint")}</p>
        )}
        <style>{`
          .lib-search { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-bottom: var(--space-4); }
          .lib-kind { width: 140px; }
          .lib-q { flex: 1; min-width: 180px; }
          .lib-btn { min-height: 44px; }
          .lib-notice, .lib-hint { font-size: var(--text-sm); }
          .result-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
          .result-card { display: grid; gap: var(--space-1); color: var(--fg); text-decoration: none; }
          .result-card:hover .result-title { color: var(--accent); }
          .result-image { width: 100%; aspect-ratio: 2 / 3; object-fit: cover; border-radius: var(--radius-control); border: 1px solid var(--border); background: var(--surface-2); }
          .result-noimg { display: grid; place-items: center; font-size: 1.5rem; color: var(--muted); }
          .result-title { font-size: var(--text-sm); font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .result-provider { font-size: var(--text-xs); text-transform: uppercase; }
          @media (min-width: 640px) { .result-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
          @media (min-width: 1024px) { .result-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); } }
        `}</style>
      </Panel>

      <Panel title={t("ownBooks")}>
        {ownBooks.length === 0 ? (
          <EmptyLine>{t("noOwnBooks")}</EmptyLine>
        ) : (
          <ul className="shelf-rows">
            {ownBooks.map((item) => (
              <li key={item.id}>
                <Link href={`/library/book?key=${encodeURIComponent(item.providerId)}&title=${encodeURIComponent(item.title)}&ext=${item.providerId.endsWith(".pdf") ? "pdf" : "epub"}`} className="shelf-main">
                  <span className="shelf-title">{item.title}</span>
                  <span className="muted shelf-type">{item.providerId.endsWith(".pdf") ? "pdf" : "epub"}</span>
                  {item.percent != null ? <span className="shelf-pct">{Math.round(item.percent)}%</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
