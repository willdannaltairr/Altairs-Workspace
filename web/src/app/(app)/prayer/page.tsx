import { getTranslations } from "next-intl/server";
import { Panel } from "@/components/dashboard/widgets";
import { PrayerPanel } from "@/components/prayer/prayer-panel";

export const metadata = { title: "Solat" };
export const dynamic = "force-dynamic";

export default async function PrayerPage() {
  const t = await getTranslations("life");
  const nav = await getTranslations("nav");

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Life OS</p>
          <h1 className="daily-title">{nav("prayer")}</h1>
          <p className="muted prayer-sub">{t("prayerSub")}</p>
        </div>
        <style>{`
          .daily-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
          .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
          .prayer-sub { font-size: var(--text-sm); max-width: 58ch; margin-top: var(--space-2); }
        `}</style>
      </header>
      <Panel title={nav("prayer")}>
        <PrayerPanel />
      </Panel>
    </>
  );
}
