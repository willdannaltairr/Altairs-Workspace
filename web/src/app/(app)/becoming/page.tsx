import { getTranslations } from "next-intl/server";
import { getPersonalities, getNichesHobbies } from "@/lib/life";
import { Panel } from "@/components/dashboard/widgets";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { BecomingPanel } from "@/components/life/life-panels";

export const metadata = { title: "Menjadi" };
export const dynamic = "force-dynamic";

export default async function BecomingPage() {
  const nav = await getTranslations("nav");
  const setupT = await getTranslations("setup");
  const [persRes, nhRes] = await Promise.all([getPersonalities(), getNichesHobbies()]);

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Life OS</p>
          <h1 className="daily-title">{nav("becoming")}</h1>
        </div>
        <style>{`.daily-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); } .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }`}</style>
      </header>
      {persRes.state !== "ready" ? (
        <SetupChecklist reason={persRes.state === "unconfigured" ? setupT("unconfigured") : persRes.message} />
      ) : (
        <Panel title={nav("becoming")}>
          <BecomingPanel
            personalities={persRes.data.personalities}
            activeId={persRes.data.activeId}
            niches={nhRes.state === "ready" ? nhRes.data.niches : []}
            hobbies={nhRes.state === "ready" ? nhRes.data.hobbies : []}
          />
        </Panel>
      )}
    </>
  );
}
