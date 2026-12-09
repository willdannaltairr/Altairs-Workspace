import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getTodayDate } from "@/lib/daily";
import { getCourses, getDueFlashcards } from "@/lib/study";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { Panel } from "@/components/dashboard/widgets";
import { StudyPanel } from "@/components/study/study-panel";

export const metadata = { title: "Study" };
export const dynamic = "force-dynamic";

export default async function StudyPage() {
  const nav = await getTranslations("nav");
  const t = await getTranslations("study");
  const setupT = await getTranslations("setup");
  const date = await getTodayDate();
  const [coursesRes, cardsRes] = await Promise.all([getCourses(), getDueFlashcards(date)]);

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Study OS</p>
          <h1 className="daily-title">{nav("study")}</h1>
          <p className="muted study-sub">{t("sub")}</p>
        </div>
        <Link href="/notes" className="btn btn-ghost study-notes-link">{nav("notes")} →</Link>
        <style>{`
          .daily-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
          .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
          .study-sub { font-size: var(--text-sm); max-width: 56ch; margin-top: var(--space-2); }
          .study-notes-link { min-height: 40px; font-size: var(--text-xs); }
        `}</style>
      </header>

      {coursesRes.state !== "ready" ? (
        <SetupChecklist reason={coursesRes.state === "unconfigured" ? setupT("unconfigured") : coursesRes.message} />
      ) : (
        <Panel title={nav("study")}>
          <StudyPanel courses={coursesRes.data} dueCards={cardsRes.state === "ready" ? cardsRes.data : []} />
        </Panel>
      )}
    </>
  );
}
