import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { isStorageConfigured, safeKey, signedUrl } from "@/lib/storage";
import { getGutenbergBook, getIaBook } from "@/lib/books";
import { Panel, EmptyLine } from "@/components/dashboard/widgets";
import { BookReader } from "@/components/media/book-reader";
import { TextBookReader } from "@/components/media/text-book-reader";
import { TrackForm } from "@/components/media/track-form";

export const dynamic = "force-dynamic";

export default async function LibraryBookPage({
  searchParams,
}: {
  searchParams: Promise<{ key?: string; title?: string; ext?: string; provider?: string; id?: string }>;
}) {
  const t = await getTranslations("media");
  const params = await searchParams;
  const key = safeKey(params.key ?? "");
  const ext = params.ext === "pdf" ? "pdf" : "epub";
  const gutenbergId =
    params.provider === "gutenberg" && /^\d+$/.test(params.id ?? "") ? (params.id as string) : null;
  const gutenbergBook = gutenbergId ? await getGutenbergBook(gutenbergId) : null;
  const iaBook =
    params.provider === "ia" && params.id ? await getIaBook(params.id) : null;
  const title = params.title ?? gutenbergBook?.title ?? iaBook?.title ?? "Buku";

  let url: string | null = null;
  if (iaBook?.epubUrl) {
    url = `/api/books/file?provider=ia&id=${iaBook.id}`;
  } else if (gutenbergBook?.epubUrl) {
    url = `/api/books/file?id=${gutenbergBook.id}`;
  } else if (key && isStorageConfigured()) {
    url = await signedUrl(key);
  }
  const externalBook = iaBook ?? gutenbergBook;
  const effectiveProvider = iaBook ? "ia" : gutenbergBook ? "gutenberg" : "local";
  const effectiveProviderId = externalBook ? externalBook.id : key;
  const effectiveImage = externalBook?.image ?? null;

  return (
    <>
      <Link href="/library/books" className="note-back"><ArrowLeft size={15} aria-hidden="true" /> {t("backToLibrary")}</Link>
      <header>
        <p className="eyebrow">{ext.toUpperCase()} · {effectiveProvider}</p>
        <h1 className="book-title">{title}</h1>
        <style>{`.book-title { font-size: clamp(1.5rem, 3vw, 2.25rem); margin-top: var(--space-1); }`}</style>
      </header>

      {!effectiveProviderId ? (
        <Panel title={t("detailTitle")}><EmptyLine>{t("invalidMsg")}</EmptyLine></Panel>
      ) : effectiveProvider === "local" && !url ? (
        <Panel title={t("detailTitle")}><p className="muted book-notice" role="status">{t("storageNotConfigured")}</p></Panel>
      ) : (
        <>
          {effectiveProvider === "local" ? (
            <BookReader
              url={url as string}
              ext={ext}
              track={{ type: "book", provider: effectiveProvider, providerId: effectiveProviderId, title, image: effectiveImage, unit: null }}
            />
          ) : (
            <TextBookReader
              provider={effectiveProvider}
              providerId={effectiveProviderId}
              track={{ type: "book", provider: effectiveProvider, providerId: effectiveProviderId, title, image: effectiveImage, unit: null }}
            />
          )}
          <TrackForm type="book" provider={effectiveProvider} providerId={effectiveProviderId} title={title} image={effectiveImage} unit={null} />
        </>
      )}

      <style>{`
        .note-back { display: inline-flex; align-items: center; gap: 6px; font-size: var(--text-sm); color: var(--muted); text-decoration: none; }
        .note-back:hover { color: var(--fg); }
        .book-notice { font-size: var(--text-sm); }
      `}</style>
    </>
  );
}
