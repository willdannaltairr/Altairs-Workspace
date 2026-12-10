import { getTranslations } from "next-intl/server";
import { getShelf } from "@/lib/media";
import { ContinuingPanel, LibraryTypeCards } from "@/components/media/library-browser";

export const metadata = { title: "Library" };
export const dynamic = "force-dynamic";

// Hub Library: satu kartu per jenis media. Pencarian dan hasil tinggal di
// halaman khusus masing-masing (/library/movies, /library/tv, /library/anime,
// /library/manga, /library/music, /library/books) supaya tidak tercampur.
export default async function LibraryPage() {
  const nav = await getTranslations("nav");
  const t = await getTranslations("media");
  const shelfRes = await getShelf();
  const shelf = shelfRes.state === "ready" ? shelfRes.data : [];
  const continuing = shelf.filter((s) => s.status === "in_progress");

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Media OS</p>
          <h1 className="daily-title">{nav("library")}</h1>
          <p className="muted lib-sub">{t("sub")}</p>
        </div>
        <style>{`
          .daily-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
          .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
          .lib-sub { font-size: var(--text-sm); max-width: 56ch; margin-top: var(--space-2); }
        `}</style>
      </header>

      <LibraryTypeCards />
      <ContinuingPanel items={continuing} />
    </>
  );
}
