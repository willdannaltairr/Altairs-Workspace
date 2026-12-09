"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, Plus } from "lucide-react";
import { toggleRoutineAction, createRoutineAction, type ActionResult } from "@/lib/daily-actions";
import type { RoutineRow } from "@/lib/daily-types";

const BYDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;

export function RoutinesPanel({ routines, dueOnly = false }: { routines: RoutineRow[]; dueOnly?: boolean }) {
  const t = useTranslations("daily");
  const nav = useTranslations("nav");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const visible = dueOnly ? routines.filter((r) => r.dueToday) : routines;

  function run(promise: Promise<ActionResult>, after?: () => void) {
    startTransition(async () => {
      const result = await promise;
      if (result.status === "error") {
        setError(result.code === "db" ? t("dbErrorMsg") : t("invalidMsg"));
      } else {
        setError(null);
        after?.();
        router.refresh();
      }
    });
  }

  async function submitCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(createRoutineAction(new FormData(event.currentTarget)), () => event.currentTarget.reset());
  }

  return (
    <div className="routines-panel">
      {visible.length === 0 ? (
        <p className="muted daily-empty">{dueOnly ? t("routinesDueNone") : t("emptyList")}</p>
      ) : (
        <ul className="daily-rows">
          {visible.map((routine) => (
            <li key={routine.id} className="daily-row">
              <button
                type="button"
                className={`habit-check${routine.doneToday ? " habit-check-done" : ""}`}
                disabled={pending}
                onClick={() => run(toggleRoutineAction(routine.id))}
                aria-pressed={routine.doneToday}
                aria-label={`${routine.doneToday ? t("undoRun") : t("markDoneRun")}: ${routine.name}`}
              >
                {routine.doneToday ? <Check size={16} aria-hidden="true" /> : ""}
              </button>
              <span className="daily-row-main">
                <span className="daily-row-title">{routine.name}</span>
                <span className="muted daily-row-sub">
                  {routine.cadence}
                  {routine.rrule ? ` · ${routine.rrule}` : ""}
                  {routine.timeOfDay ? ` · ${routine.timeOfDay}` : ""}
                  {routine.durationMinutes ? ` · ${routine.durationMinutes}${t("minutesShort")}` : ""}
                </span>
                {routine.items.length > 0 ? (
                  <span className="muted daily-row-sub">{routine.items.join(" · ")}</span>
                ) : null}
              </span>
              <span className="daily-badge">{routine.dueToday ? t("dueToday") : routine.doneToday ? t("doneToday") : ""}</span>
            </li>
          ))}
        </ul>
      )}

      <button type="button" className="btn btn-ghost daily-add" onClick={() => setShowCreate((v) => !v)} aria-expanded={showCreate}>
        <Plus size={14} aria-hidden="true" /> {t("addNew")} {nav("routines")}
      </button>

      {showCreate ? (
        <form className="daily-create" onSubmit={submitCreate}>
          <div className="daily-field">
            <label className="label" htmlFor="routine-name">Name</label>
            <input id="routine-name" name="name" className="field" required maxLength={120} />
          </div>
          <div className="daily-create-grid">
            <div className="daily-field">
              <label className="label" htmlFor="routine-cadence">Cadence</label>
              <select id="routine-cadence" name="cadence" className="field" defaultValue="daily">
                <option value="daily">{t("cadenceDaily")}</option>
                <option value="weekly">{t("cadenceWeekly")}</option>
                <option value="monthly">{t("cadenceMonthly")}</option>
              </select>
            </div>
            <div className="daily-field">
              <label className="label" htmlFor="routine-time">{t("timeLabel")}</label>
              <input id="routine-time" name="timeOfDay" type="time" className="field" />
            </div>
            <div className="daily-field">
              <label className="label" htmlFor="routine-duration">{t("durationLabel")}</label>
              <input id="routine-duration" name="durationMinutes" type="number" min={0} step={5} className="field" />
            </div>
            <div className="daily-field">
              <label className="label" htmlFor="routine-monthday">{t("monthDayLabel")}</label>
              <input id="routine-monthday" name="byMonthDay" type="number" min={1} max={31} className="field" />
            </div>
          </div>
          <fieldset className="routine-byday">
            <legend className="label">{t("bydayLabel")}</legend>
            <div className="routine-days">
              {BYDAYS.map((day) => (
                <label key={day} className="routine-day">
                  <input type="checkbox" name="byday" value={day} /> {day}
                </label>
              ))}
            </div>
          </fieldset>
          <button type="submit" className="btn btn-primary" disabled={pending}>{t("create")}</button>
        </form>
      ) : null}

      {error ? <p className="daily-error" role="alert">{error}</p> : null}

      <style>{`
        .routines-panel { display: grid; gap: var(--space-4); }
        .daily-rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .daily-row {
          display: flex; align-items: center; gap: var(--space-3);
          padding: var(--space-2) 0;
          border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
          font-size: var(--text-sm);
        }
        .daily-row:last-child { border-bottom: none; }
        .daily-row-main { display: grid; flex: 1; min-width: 0; }
        .daily-row-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .daily-row-sub { font-size: var(--text-xs); }
        .daily-badge { font-size: var(--text-xs); color: var(--muted); white-space: nowrap; }
        .habit-check {
          display: grid; place-items: center; width: 38px; height: 38px; flex: 0 0 38px;
          border-radius: 10px; border: 1px solid var(--border); background: var(--surface);
          color: var(--bg); cursor: pointer;
        }
        .habit-check-done { background: var(--success); border-color: var(--success); }
        .daily-add { justify-self: start; min-height: 38px; font-size: var(--text-xs); }
        .daily-create { display: grid; gap: var(--space-3); padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-control); background: var(--surface-2); }
        .daily-create-grid { display: grid; gap: var(--space-3); }
        .daily-field { min-width: 0; }
        .daily-empty { font-size: var(--text-sm); }
        .daily-error { font-size: var(--text-sm); color: var(--danger); }
        .routine-byday { border: 1px solid var(--border); border-radius: var(--radius-control); padding: var(--space-3); margin: 0; }
        .routine-days { display: flex; flex-wrap: wrap; gap: var(--space-3); font-size: var(--text-sm); }
        .routine-day { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
        @media (min-width: 640px) { .daily-create-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      `}</style>
    </div>
  );
}
