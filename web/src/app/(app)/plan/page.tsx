import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getGoals } from "@/lib/life";
import { Panel, EmptyLine } from "@/components/dashboard/widgets";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";

export const metadata = { title: "Rencana" };
export const dynamic = "force-dynamic";

const HORIZONS = ["life", "ten_year", "three_year", "one_year", "quarter", "month", "week"] as const;

export default async function PlanPage() {
  const nav = await getTranslations("nav");
  const t = await getTranslations("life");
  const setupT = await getTranslations("setup");
  const result = await getGoals();

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Life OS</p>
          <h1 className="daily-title">{nav("plan")}</h1>
          <p className="muted plan-sub">{t("planSub")}</p>
        </div>
        <style>{`
          .daily-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
          .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
          .plan-sub { font-size: var(--text-sm); max-width: 58ch; margin-top: var(--space-2); }
          .plan-grid { display: grid; gap: var(--space-6); }
          .plan-col { display: grid; gap: var(--space-3); align-content: start; }
          .plan-goal { display: grid; gap: 2px; padding: var(--space-3); border: 1px solid var(--border); border-radius: var(--radius-control); background: var(--surface-2); }
          .plan-goal-title { font-weight: 600; font-size: var(--text-sm); }
          .plan-goal-sub { font-size: var(--text-xs); color: var(--muted); }
          .plan-bar { height: 6px; border-radius: 999px; background: var(--surface); overflow: hidden; }
          .plan-bar > span { display: block; height: 100%; background: var(--accent); }
          @media (min-width: 900px) { .plan-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
        `}</style>
      </header>

      {result.state !== "ready" ? (
        <SetupChecklist reason={result.state === "unconfigured" ? setupT("unconfigured") : result.message} />
      ) : (
        <section className="plan-grid">
          {HORIZONS.map((horizon) => {
            const items = result.data.filter((g) => g.horizon === horizon);
            return (
              <Panel key={horizon} title={horizon}>
                <div className="plan-col">
                  {items.length === 0 ? (
                    <EmptyLine>—</EmptyLine>
                  ) : (
                    items.map((goal) => (
                      <div key={goal.id} className="plan-goal">
                        <span className="plan-goal-title">{goal.title}</span>
                        <span className="plan-goal-sub">{goal.domain} · {goal.progress}%{goal.targetDate ? ` · ${goal.targetDate}` : ""}</span>
                        <span className="plan-bar" role="progressbar" aria-valuenow={goal.progress} aria-valuemin={0} aria-valuemax={100}>
                          <span style={{ width: `${goal.progress}%` }} />
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </Panel>
            );
          })}
          <p className="muted">
            <Link href="/goals" className="panel-link">{nav("goals")} →</Link>
          </p>
        </section>
      )}
    </>
  );
}
