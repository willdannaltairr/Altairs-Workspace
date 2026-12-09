import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { isStorageConfigured, safeKey, signedUrl } from "@/lib/storage";
import { Panel, EmptyLine } from "@/components/dashboard/widgets";
import { BookReader } from "@/components/media/book-reader";
import { TrackForm } from "@/components/media/track-form";

export const dynamic = "force-dynamic";

export default async function LibraryBookPage({
  searchParams,
}: {
  searchParams: Promise<{ key?: string; title?: string; ext?: string }>;
}) {
  const t = await getTranslations("media");
  const params = await searchParams;
  const key = safeKey(params.key ?? "");
  const ext = params.ext === "pdf" ? "pdf" : "epub";
  const title = params.title ?? "Buku";

  let url: string | null = null;
  if (key && isStorageConfigured()) {
    url = await signedUrl(key);
  }

  return (
    <>
      <Link href="/library" className="note-back"><ArrowLeft size={15} aria-hidden="true" /> {t("backToLibrary")}</Link>
      <header>
        <p className="eyebrow">{ext.toUpperCase()} · local</p>
        <h1 className="book-title">{title}</h1>
        <style>{`.book-title { font-size: clamp(1.5rem, 3vw, 2.25rem); margin-top: var(--space-1); }`}</style>
      </header>

      {!key ? (
        <Panel title={t("detailTitle")}><EmptyLine>{t("invalidMsg")}</EmptyLine></Panel>
      ) : !url ? (
        <Panel title={t("detailTitle")}><p className="muted book-notice" role="status">{t("storageNotConfigured")}</p></Panel>
      ) : (
        <>
          <BookReader
            url={url}
            ext={ext}
            track={{ type: "book", provider: "local", providerId: key, title, image: null, unit: null }}
          />
          <TrackForm type="book" provider="local" providerId={key} title={title} image={null} unit={null} />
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
