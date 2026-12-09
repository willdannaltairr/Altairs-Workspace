import { getTranslations } from "next-intl/server";
import { getProjects, getGoals } from "@/lib/life";
import { Panel } from "@/components/dashboard/widgets";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { ProjectsPanel } from "@/components/life/projects-panel";

export const metadata = { title: "Proyek" };
export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const nav = await getTranslations("nav");
  const setupT = await getTranslations("setup");
  const [projectsRes, goalsRes] = await Promise.all([getProjects(), getGoals()]);

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Life OS</p>
          <h1 className="daily-title">{nav("projects")}</h1>
        </div>
        <style>{`.daily-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); } .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }`}</style>
      </header>
      {projectsRes.state !== "ready" ? (
        <SetupChecklist reason={projectsRes.state === "unconfigured" ? setupT("unconfigured") : projectsRes.message} />
      ) : (
        <Panel title={nav("projects")}>
          <ProjectsPanel projects={projectsRes.data} goals={goalsRes.state === "ready" ? goalsRes.data : []} />
        </Panel>
      )}
    </>
  );
}
