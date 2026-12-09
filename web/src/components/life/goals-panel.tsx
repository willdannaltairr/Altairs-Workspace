"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, Plus } from "lucide-react";
import { createGoalAction, setGoalProgressAction, addGoalMilestoneAction, toggleMilestoneAction } from "@/lib/life-actions";
import { DOMAINS } from "@/lib/daily-types";
import type { GoalRow } from "@/lib/life";

const HORIZONS = ["life", "ten_year", "three_year", "one_year", "quarter", "month", "week"] as const;

export function GoalsPanel({ goals }: { goals: GoalRow[] }) {
  const t = useTranslations("life");
  const d = useTranslations("daily");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(promise: Promise<{ status: string; code?: string }>, after?: () => void) {
    startTransition(async () => {
      const result = await promise;
      if (result.status === "error") {
        setError(result.code === "db" ? d("dbErrorMsg") : d("invalidMsg"));
        return;
      }
      setError(null);
      after?.();
      router.refresh();
    });
  }

  function renderGoal(goal: GoalRow, depth: number) {
    const children = goals.filter((g) => g.parentId === goal.id);
    return (
      <li key={goal.id} className="goal-node" style={{ marginLeft: depth ? 18 : 0 }}>
        <div className="goal-row">
          <span className="goal-main">
            <span className="goal-title">{goal.title}</span>
            <span className="muted goal-sub">
              {goal.domain} · {goal.horizon} · {goal.status}
              {goal.targetDate ? ` · ${goal.targetDate}` : ""}
              {goal.linkedTasksTotal > 0 ? ` · task ${goal.linkedTasksDone}/${goal.linkedTasksTotal}` : ""}
            </span>
          </span>
          <span className="goal-pct">{goal.progress}%</span>
        </div>
        <div className="progress" role="progressbar" aria-valuenow={goal.progress} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${goal.progress}%` }} />
        </div>
        <div className="goal-actions">
          {[0, 25, 50, 75, 100].map((v) => (
            <button key={v} type="button" className={`chip${goal.progress === v ? " chip-active" : ""}`} disabled={pending} onClick={() => run(setGoalProgressAction(goal.id, v))} aria-pressed={goal.progress === v}>
              {v}%
            </button>
          ))}
        </div>
        {goal.description ? <p className="muted goal-desc">{goal.description}</p> : null}
        {goal.milestones.length > 0 ? (
          <ul className="milestone-list">
            {goal.milestones.map((m) => (
              <li key={m.id} className="milestone-row">
                <button
                  type="button"
                  className={`habit-check${m.done ? " habit-check-done" : ""}`}
                  disabled={pending}
                  onClick={() => run(toggleMilestoneAction("goal", m.id, !m.done))}
                  aria-pressed={m.done}
                  aria-label={m.title}
                >
                  {m.done ? <Check size={13} aria-hidden="true" /> : ""}
                </button>
                <span className="milestone-title">{m.title}</span>
                {m.dueDate ? <span className="muted">{m.dueDate}</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            run(addGoalMilestoneAction(new FormData(e.currentTarget)), () => e.currentTarget.reset());
          }}
        >
          <input type="hidden" name="goalId" value={goal.id} />
          <input name="title" className="field inline-input" placeholder={t("milestone")} aria-label={t("milestone")} required maxLength={300} />
          <input name="dueDate" type="date" className="field inline-date" aria-label={t("dueDate")} />
          <button type="submit" className="btn btn-ghost inline-btn" disabled={pending}><Plus size={13} aria-hidden="true" /> {t("milestone")}</button>
        </form>
        {children.length > 0 ? <ul className="goal-children">{children.map((c) => renderGoal(c, depth + 1))}</ul> : null}
      </li>
    );
  }

  const roots = goals.filter((g) => !g.parentId || !goals.some((p) => p.id === g.parentId));

  return (
    <div className="goals-wrap">
      {goals.length === 0 ? (
        <p className="muted empty">{d("emptyList")}</p>
      ) : (
        <ul className="goal-tree">{roots.map((g) => renderGoal(g, 0))}</ul>
      )}

      <form
        className="create-box"
        onSubmit={(e) => {
          e.preventDefault();
          run(createGoalAction(new FormData(e.currentTarget)), () => e.currentTarget.reset());
        }}
      >
        <h3 className="create-title">{t("newGoal")}</h3>
        <input name="title" className="field" placeholder={t("goalTitle")} aria-label={t("goalTitle")} required maxLength={300} />
        <textarea name="description" className="field create-textarea" placeholder={t("description")} aria-label={t("description")} rows={2} maxLength={2000} />
        <div className="create-row">
          <select name="domain" className="field" defaultValue="craft" aria-label="Domain">
            {DOMAINS.map((dom) => (<option key={dom} value={dom}>{dom}</option>))}
          </select>
          <select name="horizon" className="field" defaultValue="one_year" aria-label={t("horizon")}>
            {HORIZONS.map((h) => (<option key={h} value={h}>{h}</option>))}
          </select>
          <select name="parentId" className="field" defaultValue="" aria-label={t("parentGoal")}>
            <option value="">— {t("parentGoal")}</option>
            {goals.map((g) => (<option key={g.id} value={g.id}>{g.title}</option>))}
          </select>
          <input name="targetDate" type="date" className="field" aria-label={t("dueDate")} />
        </div>
        <button type="submit" className="btn btn-primary inline-btn" disabled={pending}>{d("create")}</button>
      </form>

      {error ? <p className="daily-error" role="alert">{error}</p> : null}

      <style>{`
        .goals-wrap { display: grid; gap: var(--space-5, 20px); }
        .empty { font-size: var(--text-sm); }
        .goal-tree, .goal-children { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-4); }
        .goal-node { display: grid; gap: var(--space-2); padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface-2); }
        .goal-row { display: flex; align-items: baseline; gap: var(--space-3); }
        .goal-main { display: grid; flex: 1; min-width: 0; }
        .goal-title { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .goal-sub { font-size: var(--text-xs); }
        .goal-pct { font-variant-numeric: tabular-nums; color: var(--accent); font-weight: 600; }
        .goal-desc { font-size: var(--text-sm); margin: 0; }
        .progress { height: 6px; border-radius: 999px; background: var(--surface); overflow: hidden; }
        .progress span { display: block; height: 100%; background: var(--accent); border-radius: inherit; }
        .goal-actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
        .chip {
          display: inline-flex; align-items: center; min-height: 30px; padding: 0 var(--space-3);
          border: 1px solid var(--border); border-radius: 999px; background: transparent;
          color: var(--muted); font-size: var(--text-xs); cursor: pointer; font-family: var(--font-body);
        }
        .chip-active { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 55%, var(--border)); }
        .milestone-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .milestone-row { display: flex; align-items: center; gap: var(--space-2); font-size: var(--text-sm); padding: var(--space-1) 0; }
        .milestone-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .habit-check {
          display: grid; place-items: center; width: 30px; height: 30px; flex: 0 0 30px;
          border-radius: 8px; border: 1px solid var(--border); background: var(--surface);
          color: var(--bg); cursor: pointer;
        }
        .habit-check-done { background: var(--success); border-color: var(--success); }
        .inline-form { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; }
        .inline-input { flex: 1; min-width: 150px; min-height: 38px; }
        .inline-date { min-height: 38px; }
        .inline-btn { min-height: 38px; font-size: var(--text-xs); }
        .create-box { display: grid; gap: var(--space-2); padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); max-width: 680px; }
        .create-title { font-size: 1rem; display: flex; align-items: center; gap: var(--space-2); }
        .create-textarea { padding: var(--space-3); resize: vertical; }
        .create-row { display: grid; gap: var(--space-2); }
        .daily-error { font-size: var(--text-sm); color: var(--danger); }
        @media (min-width: 640px) { .create-row { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      `}</style>
    </div>
  );
}
