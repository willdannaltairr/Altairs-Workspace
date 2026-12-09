import { getTranslations } from "next-intl/server";
import { getTodayDate, getConstraints } from "@/lib/daily";
import { Panel, formatDateLong } from "@/components/dashboard/widgets";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { ConstraintsPanel } from "@/components/daily/constraints-panel";

export const metadata = { title: "Batas" };
export const dynamic = "force-dynamic";

export default async function ConstraintsPage() {
  const nav = await getTranslations("nav");
  const setupT = await getTranslations("setup");
  const date = await getTodayDate();
  const result = await getConstraints(date);

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Daily OS</p>
          <h1 className="daily-title">{nav("constraints")}</h1>
          <p className="muted daily-date">{formatDateLong(new Date(`${date}T12:00:00`))}</p>
        </div>
        <style>{`
          .daily-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
          .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
          .daily-date { font-size: var(--text-sm); margin-top: var(--space-1); text-transform: capitalize; }
        `}</style>
      </header>

      {result.state !== "ready" ? (
        <SetupChecklist reason={result.state === "unconfigured" ? setupT("unconfigured") : result.message} />
      ) : (
        <Panel title={nav("constraints")}>
          <ConstraintsPanel constraints={result.data} />
        </Panel>
      )}
    </>
  );
}
