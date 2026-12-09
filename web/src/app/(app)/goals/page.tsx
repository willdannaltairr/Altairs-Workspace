import { getTranslations } from "next-intl/server";
import { getGoals } from "@/lib/life";
import { Panel } from "@/components/dashboard/widgets";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { GoalsPanel } from "@/components/life/goals-panel";

export const metadata = { title: "Goals" };
export const dynamic = "force-dynamic";

export default async function GoalsPage() {
  const nav = await getTranslations("nav");
  const setupT = await getTranslations("setup");
  const result = await getGoals();

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Life OS</p>
          <h1 className="daily-title">{nav("goals")}</h1>
        </div>
        <style>{`.daily-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); } .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }`}</style>
      </header>
      {result.state !== "ready" ? (
        <SetupChecklist reason={result.state === "unconfigured" ? setupT("unconfigured") : result.message} />
      ) : (
        <Panel title={nav("goals")}><GoalsPanel goals={result.data} /></Panel>
      )}
    </>
  );
}
