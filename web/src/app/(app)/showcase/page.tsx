import { getTranslations } from "next-intl/server";
import { getShowcase } from "@/lib/life";
import { Panel } from "@/components/dashboard/widgets";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { ShowcasePanel } from "@/components/life/life-panels";

export const metadata = { title: "Showcase" };
export const dynamic = "force-dynamic";

export default async function ShowcasePage() {
  const nav = await getTranslations("nav");
  const setupT = await getTranslations("setup");
  const result = await getShowcase();

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Life OS</p>
          <h1 className="daily-title">{nav("showcase")}</h1>
        </div>
        <style>{`.daily-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); } .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }`}</style>
      </header>
      {result.state !== "ready" ? (
        <SetupChecklist reason={result.state === "unconfigured" ? setupT("unconfigured") : result.message} />
      ) : (
        <Panel title={nav("showcase")}><ShowcasePanel data={result.data} /></Panel>
      )}
    </>
  );
}
