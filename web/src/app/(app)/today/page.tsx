import Link from "next/link";
import { Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getDashboard } from "@/lib/db";
import {
  getTodayDate,
  getHabits,
  getOpenTasks,
  getRoutines,
  getConstraints,
  getJournal,
  getRewards,
} from "@/lib/daily";
import { Panel, EmptyLine, formatDateLong } from "@/components/dashboard/widgets";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { HabitsPanel } from "@/components/daily/habits-panel";
import { TasksPanel } from "@/components/daily/tasks-panel";
import { RoutinesPanel } from "@/components/daily/routines-panel";
import { ConstraintsPanel } from "@/components/daily/constraints-panel";
import { FocusTimer } from "@/components/daily/focus-timer";
import { RewardPanel } from "@/components/daily/reward-panel";

export const metadata = { title: "Today" };
export const dynamic = "force-dynamic";

export default async function TodayPage() {
  const nav = await getTranslations("nav");
  const t = await getTranslations("daily");
  const setupT = await getTranslations("setup");
  const date = await getTodayDate();
  const [dash, habitsRes, tasksRes, routinesRes, constraintsRes, journalRes, rewardsRes] = await Promise.all([
    getDashboard(),
    getHabits(date),
    getOpenTasks(date),
    getRoutines(date),
    getConstraints(date),
    getJournal(date),
    getRewards(date),
  ]);

  const header = (
    <header className="daily-head">
      <div>
        <p className="eyebrow">Altair&apos;s Workspace</p>
        <h1 className="daily-title">{nav("today")}</h1>
        <p className="muted daily-date">{formatDateLong(new Date(`${date}T12:00:00`))}</p>
      </div>
      {journalRes.state === "ready" ? (
        <p className="daily-badge">
          {journalRes.data.today ? t("journalDoneToday") : t("journalMissingToday")}
        </p>
      ) : null}
      <style>{`
        .daily-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
        .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
        .daily-date { font-size: var(--text-sm); margin-top: var(--space-1); text-transform: capitalize; }
        .daily-badge { font-size: var(--text-xs); color: var(--muted); border: 1px solid var(--border); border-radius: 999px; padding: var(--space-1) var(--space-3); }
      `}</style>
    </header>
  );

  if (dash.state !== "ready") {
    return (
      <>
        {header}
        <SetupChecklist reason={dash.state === "unconfigured" ? setupT("unconfigured") : dash.message} />
      </>
    );
  }

  const habits = habitsRes.state === "ready" ? habitsRes.data : [];
  const tasks = tasksRes.state === "ready" ? tasksRes.data : [];
  const routines = routinesRes.state === "ready" ? routinesRes.data : [];
  const constraints = constraintsRes.state === "ready" ? constraintsRes.data : [];
  const rewards = rewardsRes.state === "ready" ? rewardsRes.data : [];
  const data = dash.data;

  return (
    <>
      {header}

      <section className="today-grid">
        <div className="today-col">
          <Panel title={nav("habits")} action={<Link href="/habits" className="panel-link">→</Link>}>
            <HabitsPanel habits={habits} />
          </Panel>
          <Panel title={nav("today")} action={<Link href="/calendar" className="panel-link">{nav("calendar")}</Link>}>
            <TasksPanel tasks={tasks} />
          </Panel>
          <Panel title={t("focus")}>
            <FocusTimer tasks={tasks} />
          </Panel>
        </div>

        <div className="today-col">
          <article className="quote-card">
            <Sparkles size={18} aria-hidden="true" className="quote-icon" />
            {data.quote ? (
              <>
                <blockquote>
                  <p>“{data.quote.text}”</p>
                  <cite>— {data.quote.author}</cite>
                </blockquote>
                <p className="eyebrow quote-era">{data.quote.era}</p>
              </>
            ) : (
              <EmptyLine>{t("emptyList")}</EmptyLine>
            )}
          </article>

          <Panel title={nav("routines")} action={<Link href="/routines" className="panel-link">→</Link>}>
            <RoutinesPanel routines={routines} dueOnly />
          </Panel>

          <Panel title={nav("constraints")} action={<Link href="/constraints" className="panel-link">→</Link>}>
            <ConstraintsPanel constraints={constraints} />
          </Panel>

          <Panel title={t("rewardsTitle")}>
            <RewardPanel rewards={rewards} level={data.level?.level ?? null} />
          </Panel>
        </div>
      </section>

      <style>{`
        .today-grid { display: grid; gap: var(--space-6); align-items: start; }
        .today-col { display: grid; gap: var(--space-6); align-content: start; min-width: 0; }
        .quote-card {
          display: grid; align-content: space-between; gap: var(--space-4);
          padding: var(--space-6);
          border-radius: var(--radius-card);
          border: 1px solid var(--border);
          background:
            linear-gradient(160deg, color-mix(in srgb, var(--accent-2) 10%, transparent), transparent 60%),
            var(--surface-2);
        }
        .quote-icon { color: var(--accent); }
        .quote-card blockquote { margin: 0; }
        .quote-card blockquote p { font-family: var(--font-display); font-size: clamp(1.15rem, 1.8vw, 1.5rem); line-height: 1.35; }
        .quote-card cite { display: block; margin-top: var(--space-3); font-style: normal; font-size: var(--text-sm); color: var(--muted); }
        .quote-era { font-size: 0.625rem; }
        .panel-link { font-size: var(--text-xs); color: var(--muted); text-decoration: none; }
        .panel-link:hover { color: var(--fg); }
        @media (min-width: 1024px) {
          .today-grid { grid-template-columns: 1.25fr 1fr; }
        }
      `}</style>
    </>
  );
}
