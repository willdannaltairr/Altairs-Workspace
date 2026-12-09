import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { getDashboard } from "@/lib/db";
import {
  BalanceRadar,
  DomainLegend,
  EmptyLine,
  LevelRing,
  Panel,
  ProgressBar,
  Stat,
  formatDateLong,
  formatIdr,
} from "@/components/dashboard/widgets";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { BalanceOrb } from "@/components/balance/balance-orb";
import { WidgetOrder } from "@/components/dashboard/widget-order";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const t = await getTranslations("dashboard");
  const navT = await getTranslations("nav");
  const setupT = await getTranslations("setup");
  const state = await getDashboard();

  if (state.state === "unconfigured") {
    return (
      <>
        <PageHeader />
        <SetupChecklist reason={setupT("unconfigured")} />
      </>
    );
  }

  if (state.state === "error") {
    return (
      <>
        <PageHeader />
        <SetupChecklist reason={state.message} />
      </>
    );
  }

  const data = state.data;
  const balanceTotal = data.balance?.total;
  const level = data.level;

  return (
    <>
      <PageHeader total={balanceTotal} />

      <WidgetOrder
        sections={[
          {
            id: "hero",
            label: t("today"),
            node: (
      <section className="hero-grid">
        <article className="hero-card">
          <div className="hero-top">
            <div>
              <p className="eyebrow">{t("today")}</p>
              <h2 className="hero-level">{level?.title ?? "Initiate"}</h2>
              <p className="muted hero-sub">
                {level ? t("xpTotal", { xp: level.total_xp }) : t("noXp")}
                {level?.next_min_xp ? ` · ${t("xpToNext", { xp: Math.max(0, level.next_min_xp - level.total_xp) })}` : ""}
              </p>
            </div>
            <LevelRing level={level?.level ?? 1} totalXp={level?.total_xp ?? 0} nextXp={level?.next_min_xp ?? null} />
          </div>

          <div className="hero-stats">
            <Stat label="Habit" value={`${data.today.habits_done}/${data.today.habits_total}`} hint={t("statHabitsDone")} />
            <Stat label="Task" value={`${data.today.tasks_done}`} hint={t("statTasksOpen", { count: data.today.tasks_open })} />
            <Stat label="Fokus" value={`${data.today.focus_minutes}m`} hint={t("statFocus")} />
            <Stat label="XP" value={`+${data.today.xp}`} hint={t("statXpToday")} />
          </div>
        </article>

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
            <EmptyLine>{t("quoteWaiting")}</EmptyLine>
          )}
        </article>
      </section>
            ),
          },
          {
            id: "balance",
            label: t("balance"),
            node: (
      <section className="balance-grid">
        <Panel
          title={t("balance")}
          action={
            <Link href="/today" className="panel-link">
              {t("detail")} <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          }
        >
          <div className="balance-body">
            <BalanceRadar scores={data.balance?.domains ?? {}} ariaLabel={t("radarLabel")} />
            <div className="balance-side">
              <div className="balance-total">
                <span className="balance-number">{balanceTotal === null || balanceTotal === undefined ? "—" : Math.round(balanceTotal)}</span>
                <span className="muted">{t("harmonicMean")}</span>
              </div>
              <BalanceOrb score={balanceTotal ?? null} />
              <DomainLegend scores={data.balance?.domains ?? {}} />
              <p className="balance-note muted">{t("harmonicNote")}</p>
            </div>
          </div>
        </Panel>

        <Panel title={t("today")} action={<Link href="/habits" className="panel-link">{t("manage")}</Link>}>
          {data.habits.length === 0 ? (
            <EmptyLine>{t("noHabits")}</EmptyLine>
          ) : (
            <ul className="rows">
              {data.habits.map((habit) => (
                <li key={habit.id} className="row">
                  <span className={`check${habit.done ? " check-done" : ""}`} aria-hidden="true">
                    {habit.done ? "✓" : ""}
                  </span>
                  <span className="row-title">{habit.name}</span>
                  {habit.streak > 0 ? <span className="row-badge">{t("dayStreak", { count: habit.streak })}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </section>
            ),
          },
          {
            id: "quick",
            label: t("tasks"),
            node: (
      <section className="three-grid">
        <Panel title={t("tasks")} action={<Link href="/today" className="panel-link">{t("all")}</Link>}>
          {data.tasks.length === 0 ? (
            <EmptyLine>{t("noTasks")}</EmptyLine>
          ) : (
            <ul className="rows">
              {data.tasks.map((task) => (
                <li key={task.id} className="row">
                  <span className={`prio prio-${task.priority}`} aria-hidden="true" />
                  <span className="row-title">{task.title}</span>
                  <span className="row-badge muted">{task.domain}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={t("constraints")} action={<Link href="/constraints" className="panel-link">{t("configure")}</Link>}>
          {data.constraints.length === 0 ? (
            <EmptyLine>{t("noConstraints")}</EmptyLine>
          ) : (
            <ul className="rows">
              {data.constraints.slice(0, 6).map((item) => (
                <li key={item.id} className="row">
                  <span className={`signal${item.met ? " signal-ok" : ""}`} aria-hidden="true" />
                  <span className="row-title">{item.name}</span>
                  <span className="row-badge muted">
                    {item.kind === "limit" ? "≤" : "≥"} {item.limit_value} {item.metric}
                  </span>
                  {item.hard ? <span className="row-badge row-hard">{t("hard")}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={navT("finance")} action={<Link href="/finance" className="panel-link">{t("constraintsOpen")}</Link>}>
          {data.cashflow ? (
            <div className="cashflow">
              <div>
                <p className="eyebrow">{t("income")}</p>
                <p className="cash-value">{formatIdr(data.cashflow.income)}</p>
              </div>
              <div>
                <p className="eyebrow">{t("expense")}</p>
                <p className="cash-value">{formatIdr(data.cashflow.expense)}</p>
              </div>
              <div>
                <p className="eyebrow">{t("net")}</p>
                <p className={`cash-value${data.cashflow.net < 0 ? " cash-negative" : ""}`}>
                  {formatIdr(data.cashflow.net)}
                </p>
              </div>
            </div>
          ) : (
            <EmptyLine>{t("noCashflow")}</EmptyLine>
          )}
        </Panel>
      </section>
            ),
          },
          {
            id: "media",
            label: t("continue"),
            node: (
      <section className="two-grid">
        <Panel title={t("continue")} action={<Link href="/library" className="panel-link">{navT("library")}</Link>}>
          {data.continue_media.length === 0 ? (
            <EmptyLine>{t("noMedia")}</EmptyLine>
          ) : (
            <ul className="media-rows">
              {data.continue_media.map((item) => (
                <li key={item.id}>
                  <span className="media-type">{item.type}</span>
                  <span className="row-title">{item.title}</span>
                  <span className="media-progress">{item.percent ? `${Math.round(item.percent)}%` : "—"}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={t("projects")} action={<Link href="/projects" className="panel-link">{t("all")}</Link>}>
          {data.projects.length === 0 ? (
            <EmptyLine>{t("noProjects")}</EmptyLine>
          ) : (
            <ul className="project-rows">
              {data.projects.map((project) => (
                <li key={project.id}>
                  <div className="project-head">
                    <span className="row-title">{project.name}</span>
                    <span className="muted">{project.progress}%</span>
                  </div>
                  <ProgressBar value={project.progress} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </section>
            ),
          },
        ]}
      />

      <style>{`
        .hero-grid { display: grid; gap: var(--space-6); }
        .hero-card {
          display: grid;
          gap: var(--space-6);
          padding: var(--space-6);
          border-radius: var(--radius-card);
          border: 1px solid var(--border);
          background:
            radial-gradient(120% 100% at 0% 0%, color-mix(in srgb, var(--accent) 12%, transparent), transparent 55%),
            var(--surface);
        }
        .hero-top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); }
        .hero-level { font-size: clamp(1.75rem, 3vw, 2.5rem); }
        .hero-sub { font-size: var(--text-sm); margin-top: var(--space-1); }
        .hero-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
        .quote-card {
          position: relative;
          display: grid;
          align-content: space-between;
          gap: var(--space-4);
          padding: var(--space-6);
          border-radius: var(--radius-card);
          border: 1px solid var(--border);
          background:
            linear-gradient(160deg, color-mix(in srgb, var(--accent-2) 10%, transparent), transparent 60%),
            var(--surface-2);
        }
        .quote-icon { color: var(--accent); }
        .quote-card blockquote { margin: 0; }
        .quote-card blockquote p {
          font-family: var(--font-display);
          font-size: clamp(1.15rem, 1.8vw, 1.5rem);
          line-height: 1.35;
        }
        .quote-card cite {
          display: block;
          margin-top: var(--space-3);
          font-style: normal;
          font-size: var(--text-sm);
          color: var(--muted);
        }
        .quote-era { font-size: 0.625rem; }
        .balance-grid { display: grid; gap: var(--space-6); }
        .balance-body { display: grid; gap: var(--space-6); align-items: center; justify-items: center; }
        .balance-side { display: grid; gap: var(--space-4); width: 100%; }
        .balance-total { display: flex; align-items: baseline; gap: var(--space-2); }
        .balance-number { font-family: var(--font-display); font-size: 2.5rem; line-height: 1; }
        .balance-note { font-size: var(--text-xs); max-width: 46ch; }
        .three-grid, .two-grid { display: grid; gap: var(--space-6); }
        .rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .row {
          display: flex;
          align-items: center;
          gap: var(--space-3);
          padding: var(--space-2) 0;
          border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
          font-size: var(--text-sm);
        }
        .row:last-child { border-bottom: none; }
        .row-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .row-badge { font-size: 0.6875rem; color: var(--muted); white-space: nowrap; }
        .row-hard { color: var(--danger); }
        .check {
          display: grid;
          place-items: center;
          width: 18px;
          height: 18px;
          border-radius: 5px;
          border: 1px solid var(--border);
          font-size: 0.75rem;
          color: var(--bg);
          flex: 0 0 18px;
        }
        .check-done { background: var(--success); border-color: var(--success); color: #0b0b0c; }
        .prio { width: 7px; height: 7px; border-radius: 50%; background: var(--border); flex: 0 0 7px; }
        .prio-high { background: var(--warning); }
        .prio-critical { background: var(--danger); }
        .signal { width: 7px; height: 7px; border-radius: 50%; background: var(--danger); flex: 0 0 7px; }
        .signal-ok { background: var(--success); }
        .cashflow { display: grid; gap: var(--space-4); }
        .cash-value { font-family: var(--font-display); font-size: 1.25rem; font-variant-numeric: tabular-nums; }
        .cash-negative { color: var(--danger); }
        .media-rows { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); }
        .media-rows li { display: flex; align-items: center; gap: var(--space-3); font-size: var(--text-sm); }
        .media-type {
          font-size: 0.625rem;
          text-transform: uppercase;
          letter-spacing: 0.1em;
          color: var(--muted);
          border: 1px solid var(--border);
          border-radius: 4px;
          padding: 2px 5px;
        }
        .media-progress { margin-left: auto; font-variant-numeric: tabular-nums; color: var(--muted); }
        .project-rows { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-4); }
        .project-head { display: flex; justify-content: space-between; gap: var(--space-3); font-size: var(--text-sm); margin-bottom: var(--space-2); }
        .panel-link {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: var(--text-xs);
          color: var(--muted);
          text-decoration: none;
        }
        .panel-link:hover { color: var(--fg); }
        @media (min-width: 900px) {
          .hero-grid { grid-template-columns: 1.6fr 1fr; }
          .balance-grid { grid-template-columns: 1.4fr 1fr; }
          .balance-body { grid-template-columns: auto 1fr; justify-items: start; }
          .two-grid { grid-template-columns: 1fr 1fr; }
          .three-grid { grid-template-columns: repeat(3, 1fr); }
          .hero-stats { grid-template-columns: repeat(4, minmax(0, 1fr)); }
        }
      `}</style>
    </>
  );
}

async function PageHeader({ total }: { total?: number | null }) {
  const t = await getTranslations("dashboard");
  return (
    <header className="page-header">
      <div>
        <p className="eyebrow">Altair&apos;s Workspace</p>
        <h1 className="page-title">{t("title")}</h1>
        <p className="muted page-date">{formatDateLong(new Date())}</p>
      </div>
      <div className="page-badge">
        <p className="eyebrow">{t("scoreToday")}</p>
        <p className="page-badge-value">{total === null || total === undefined ? "—" : Math.round(total)}</p>
      </div>

      <style>{`
        .page-header { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
        .page-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
        .page-date { font-size: var(--text-sm); margin-top: var(--space-1); text-transform: capitalize; }
        .page-badge {
          display: none;
          text-align: right;
          padding: var(--space-3) var(--space-4);
          border: 1px solid var(--border);
          border-radius: var(--radius-card);
          background: var(--surface);
        }
        .page-badge-value { font-family: var(--font-display); font-size: 1.5rem; line-height: 1.1; }
        @media (min-width: 640px) { .page-badge { display: block; } }
      `}</style>
    </header>
  );
}
