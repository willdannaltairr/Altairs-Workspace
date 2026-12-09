import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getGraphData } from "@/lib/notes";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { GraphView } from "@/components/notes/graph-view";

export const metadata = { title: "Graph" };
export const dynamic = "force-dynamic";

export default async function NotesGraphPage() {
  const t = await getTranslations("notes");
  const setupT = await getTranslations("setup");
  const result = await getGraphData();

  return (
    <>
      <Link href="/notes" className="note-back"><ArrowLeft size={15} aria-hidden="true" /> {t("backToNotes")}</Link>
      <header className="daily-head">
        <div>
          <p className="eyebrow">{t("graphEyebrow")}</p>
          <h1 className="daily-title">{t("graphTitle")}</h1>
          <p className="muted graph-sub">{t("graphSub")}</p>
        </div>
        <style>{`
          .note-back { display: inline-flex; align-items: center; gap: 6px; font-size: var(--text-sm); color: var(--muted); text-decoration: none; }
          .note-back:hover { color: var(--fg); }
          .daily-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
          .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
          .graph-sub { font-size: var(--text-sm); max-width: 58ch; margin-top: var(--space-2); }
        `}</style>
      </header>

      {result.state !== "ready" ? (
        <SetupChecklist reason={result.state === "unconfigured" ? setupT("unconfigured") : result.message} />
      ) : (
        <GraphView data={result.data} />
      )}
    </>
  );
}
