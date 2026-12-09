import { getTranslations } from "next-intl/server";
import { fetchAllNews } from "@/lib/news";
import { Panel } from "@/components/dashboard/widgets";
import { NewsPanel } from "@/components/life/news-panel";

export const metadata = { title: "Berita" };
export const dynamic = "force-dynamic";

export default async function NewsPage() {
  const t = await getTranslations("life");
  const nav = await getTranslations("nav");
  const { items, errors } = await fetchAllNews();

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Life OS</p>
          <h1 className="daily-title">{nav("news")}</h1>
          <p className="muted news-sub">{t("newsSub")}</p>
        </div>
        <style>{`
          .daily-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
          .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
          .news-sub { font-size: var(--text-sm); max-width: 58ch; margin-top: var(--space-2); }
        `}</style>
      </header>
      <Panel title={nav("news")}>
        <NewsPanel items={items} errors={errors} />
      </Panel>
    </>
  );
}
