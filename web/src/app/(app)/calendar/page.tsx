import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getTodayDate, getCalendarRange, type CalendarDay } from "@/lib/daily";
import { Panel, EmptyLine } from "@/components/dashboard/widgets";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";

export const metadata = { title: "Kalender" };
export const dynamic = "force-dynamic";

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function mondayOf(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7; // Senin = 0
  return addDays(dateStr, -day);
}

function monthRange(month: string): { from: string; to: string; first: string } {
  const [y, m] = month.split("-").map(Number);
  const first = `${month}-01`;
  const next = new Date(Date.UTC(y, m, 1));
  const to = new Date(next.getTime() - 86_400_000).toISOString().slice(0, 10);
  return { from: MondayBack(first), to: addDays(to, 0), first };
}

function MondayBack(dateStr: string): string {
  return mondayOf(dateStr);
}

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

async function DayItems({ day }: { day: CalendarDay }) {
  const items = [
    ...day.tasks.map((t) => ({ kind: "task", label: t.title })),
    ...day.events.map((e) => ({ kind: "event", label: e.title })),
    ...day.routines.map((r) => ({ kind: "routine", label: r.name })),
  ];
  if (items.length === 0) return <span className="muted cal-empty">—</span>;
  return (
    <ul className="cal-items">
      {items.slice(0, 4).map((item, i) => (
        <li key={`${item.kind}-${i}`} className={`cal-item cal-${item.kind}`}>{item.label}</li>
      ))}
      {items.length > 4 ? <li className="muted">+{items.length - 4}</li> : null}
    </ul>
  );
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; view?: string; week?: string }>;
}) {
  const nav = await getTranslations("nav");
  const t = await getTranslations("daily");
  const setupT = await getTranslations("setup");
  const params = await searchParams;
  const today = await getTodayDate();
  const view = params.view === "week" || params.view === "agenda" ? params.view : "month";
  const month = /^\d{4}-\d{2}$/.test(params.month ?? "") ? (params.month as string) : today.slice(0, 7);
  const weekAnchor = /^\d{4}-\d{2}-\d{2}$/.test(params.week ?? "") ? mondayOf(params.week as string) : mondayOf(today);

  let from: string;
  let to: string;
  if (view === "month") {
    const range = monthRange(month);
    from = range.from;
    // Grid berakhir pada Minggu di minggu yang sama dengan hari terakhir bulan.
    const last = range.to;
    const mondayIdx = (new Date(`${last}T00:00:00Z`).getUTCDay() + 6) % 7;
    to = addDays(last, 6 - mondayIdx);
  } else if (view === "week") {
    from = weekAnchor;
    to = addDays(weekAnchor, 6);
  } else {
    from = today;
    to = addDays(today, 13);
  }

  const result = await getCalendarRange(from, to);

  const weekdayLabels = Array.from({ length: 7 }, (_, i) => {
    const ref = addDays("2024-01-01", i); // 1 Jan 2024 = Senin
    return new Intl.DateTimeFormat("id-ID", { weekday: "short" }).format(new Date(`${ref}T12:00:00Z`));
  });

  const viewLink = (v: string) => (v === "month" ? `/calendar?view=month&month=${month}` : v === "week" ? `/calendar?view=week&week=${weekAnchor}` : `/calendar?view=agenda`);

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Daily OS</p>
          <h1 className="daily-title">{nav("calendar")}</h1>
        </div>
        <nav className="cal-views" aria-label="Calendar view">
          {(["month", "week", "agenda"] as const).map((v) => (
            <Link key={v} href={viewLink(v)} className={`cal-view-btn${view === v ? " cal-view-active" : ""}`} aria-current={view === v ? "true" : undefined}>
              {v === "month" ? t("calendarMonth") : v === "week" ? t("calendarWeek") : t("calendarAgenda")}
            </Link>
          ))}
        </nav>
        <style>{`
          .daily-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
          .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
          .cal-views { display: flex; gap: 2px; padding: 3px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface); }
          .cal-view-btn { display: inline-flex; align-items: center; min-height: 34px; padding: 0 var(--space-3); border-radius: 999px; color: var(--muted); font-size: var(--text-xs); text-decoration: none; }
          .cal-view-active { background: var(--surface-2); color: var(--fg); }
          .cal-nav { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
          .cal-nav-title { font-weight: 600; text-transform: capitalize; }
          .cal-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
          .cal-weekday { font-size: var(--text-xs); color: var(--muted); text-align: center; padding: var(--space-1) 0; }
          .cal-cell { min-height: 84px; border: 1px solid color-mix(in srgb, var(--border) 60%, transparent); border-radius: var(--radius-control); padding: var(--space-2); display: grid; align-content: start; gap: 2px; min-width: 0; }
          .cal-cell-outside { opacity: 0.45; }
          .cal-cell-today { border-color: var(--accent); }
          .cal-daynum { font-size: var(--text-xs); font-weight: 600; display: flex; justify-content: space-between; }
          .cal-items { list-style: none; margin: 0; padding: 0; display: grid; gap: 1px; font-size: 0.625rem; }
          .cal-item { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border-radius: 3px; padding: 1px 4px; background: var(--surface-2); }
          .cal-task { background: color-mix(in srgb, var(--accent) 22%, transparent); }
          .cal-routine { background: color-mix(in srgb, var(--accent-2) 22%, transparent); }
          .cal-empty { font-size: var(--text-xs); }
          .cal-agenda { display: grid; gap: var(--space-4); }
          .cal-agenda-day { display: grid; gap: 2px; font-size: var(--text-sm); }
          .cal-week-row { display: grid; grid-template-columns: 110px 1fr; gap: var(--space-3); font-size: var(--text-sm); padding: var(--space-2) 0; border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent); }
          .cal-week-row:last-child { border-bottom: none; }
          @media (max-width: 640px) { .cal-cell { min-height: 64px; } .cal-item { display: none; } .cal-task { display: block; } }
        `}</style>
      </header>

      {result.state !== "ready" ? (
        <Panel title={nav("calendar")}>
          <SetupChecklist reason={result.state === "unconfigured" ? setupT("unconfigured") : result.message} />
        </Panel>
      ) : view === "month" ? (
        <Panel title={t("calendarMonth")}>
          <div className="cal-nav">
            <Link className="panel-link" href={`/calendar?view=month&month=${shiftMonth(month, -1)}`}>← {t("prevPeriod")}</Link>
            <span className="cal-nav-title">{new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(new Date(`${month}-15T12:00:00Z`))}</span>
            <Link className="panel-link" href={`/calendar?view=month&month=${shiftMonth(month, 1)}`}>{t("nextPeriod")} →</Link>
          </div>
          <div className="cal-grid" role="grid" aria-label={nav("calendar")}>
            {weekdayLabels.map((label, i) => (
              <div key={i} className="cal-weekday">{label}</div>
            ))}
            {result.data.map((day) => {
              const inMonth = day.date.slice(0, 7) === month;
              return (
                <div key={day.date} className={`cal-cell${inMonth ? "" : " cal-cell-outside"}${day.date === today ? " cal-cell-today" : ""}`}>
                  <span className="cal-daynum">
                    <span>{Number(day.date.slice(8, 10))}</span>
                    {day.hasJournal ? <span title={t("journalDoneToday")}>●</span> : null}
                  </span>
                  <DayItems day={day} />
                </div>
              );
            })}
          </div>
        </Panel>
      ) : view === "week" ? (
        <Panel title={t("calendarWeek")}>
          <div className="cal-nav">
            <Link className="panel-link" href={`/calendar?view=week&week=${addDays(weekAnchor, -7)}`}>← {t("prevPeriod")}</Link>
            <span className="cal-nav-title">{`${weekAnchor} – ${to}`}</span>
            <Link className="panel-link" href={`/calendar?view=week&week=${addDays(weekAnchor, 7)}`}>{t("nextPeriod")} →</Link>
          </div>
          <div>
            {result.data.map((day) => (
              <div key={day.date} className="cal-week-row">
                <span className="muted">{new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric" }).format(new Date(`${day.date}T12:00:00Z`))}{day.hasJournal ? " ●" : ""}</span>
                <DayItems day={day} />
              </div>
            ))}
          </div>
        </Panel>
      ) : (
        <Panel title={t("calendarAgenda")}>
          {result.data.every((d) => d.tasks.length + d.events.length + d.routines.length === 0) ? (
            <EmptyLine>{t("emptyList")}</EmptyLine>
          ) : (
            <div className="cal-agenda">
              {result.data.filter((d) => d.tasks.length + d.events.length + d.routines.length > 0).map((day) => (
                <div key={day.date} className="cal-agenda-day">
                  <strong>{formatDayLong(day.date)}</strong>
                  <DayItems day={day} />
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}
    </>
  );
}

function formatDayLong(dateStr: string): string {
  return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${dateStr}T12:00:00Z`));
}
