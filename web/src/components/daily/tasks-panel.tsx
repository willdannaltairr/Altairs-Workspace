"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, Plus, Trash2 } from "lucide-react";
import { createTaskAction, setTaskStatusAction, deleteTaskAction, type ActionResult } from "@/lib/daily-actions";
import { DOMAINS, type TaskRow } from "@/lib/daily-types";

export function TasksPanel({ tasks }: { tasks: TaskRow[] }) {
  const t = useTranslations("daily");
  const nav = useTranslations("nav");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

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
    run(createTaskAction(new FormData(event.currentTarget)), () => event.currentTarget.reset());
  }

  return (
    <div className="tasks-panel">
      {tasks.length === 0 ? (
        <p className="muted daily-empty">{t("noOpenTasks")}</p>
      ) : (
        <ul className="daily-rows">
          {tasks.map((task) => (
            <li key={task.id} className="daily-row">
              <span className={`prio prio-${task.priority}`} aria-hidden="true" />
              <span className="daily-row-main">
                <span className="daily-row-title">{task.title}</span>
                <span className="muted daily-row-sub">
                  {task.priority} · {task.domain}
                  {task.dueDate ? ` · ${task.dueDate}` : ""}
                  {task.estimateMinutes ? ` · ${task.estimateMinutes}${t("minutesShort")}` : ""}
                  {task.energy ? ` · ${t("energyLabel")} ${task.energy}` : ""}
                </span>
              </span>
              {task.overdue ? <span className="daily-badge daily-overdue">{t("overdueBadge")}</span> : null}
              <button
                type="button"
                className="daily-icon-btn"
                disabled={pending}
                onClick={() => run(setTaskStatusAction(task.id, true))}
                aria-label={`${t("markDone")}: ${task.title}`}
                title={t("markDone")}
              >
                <Check size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="daily-icon-btn"
                disabled={pending}
                onClick={() => run(deleteTaskAction(task.id))}
                aria-label={`${t("deleteTask")}: ${task.title}`}
                title={t("deleteTask")}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <button type="button" className="btn btn-ghost daily-add" onClick={() => setShowCreate((v) => !v)} aria-expanded={showCreate}>
        <Plus size={14} aria-hidden="true" /> {t("addNew")} {nav("today")}
      </button>

      {showCreate ? (
        <form className="daily-create" onSubmit={submitCreate}>
          <div className="daily-field">
            <label className="label" htmlFor="task-title">{t("taskTitle")}</label>
            <input id="task-title" name="title" className="field" required maxLength={200} />
          </div>
          <div className="daily-create-grid">
            <div className="daily-field">
              <label className="label" htmlFor="task-priority">Priority</label>
              <select id="task-priority" name="priority" className="field" defaultValue="medium">
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
                <option value="critical">critical</option>
              </select>
            </div>
            <div className="daily-field">
              <label className="label" htmlFor="task-domain">Domain</label>
              <select id="task-domain" name="domain" className="field" defaultValue="craft">
                {DOMAINS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div className="daily-field">
              <label className="label" htmlFor="task-due">{t("dueDate")}</label>
              <input id="task-due" name="dueDate" type="date" className="field" />
            </div>
            <div className="daily-field">
              <label className="label" htmlFor="task-estimate">{t("estimateMin")}</label>
              <input id="task-estimate" name="estimateMinutes" type="number" min={0} step={5} className="field" />
            </div>
            <div className="daily-field">
              <label className="label" htmlFor="task-energy">{t("energyLabel")}</label>
              <select id="task-energy" name="energy" className="field" defaultValue="">
                <option value="">—</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={pending}>{t("create")}</button>
        </form>
      ) : null}

      {error ? <p className="daily-error" role="alert">{error}</p> : null}

      <style>{`
        .tasks-panel { display: grid; gap: var(--space-4); }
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
        .daily-overdue { color: var(--danger); }
        .daily-icon-btn {
          display: grid; place-items: center; width: 36px; height: 36px; flex: 0 0 36px;
          border-radius: 10px; border: 1px solid var(--border); background: var(--surface);
          color: var(--muted); cursor: pointer;
        }
        .daily-icon-btn:hover { color: var(--fg); }
        .prio { width: 7px; height: 7px; border-radius: 50%; background: var(--border); flex: 0 0 7px; }
        .prio-high { background: var(--warning); }
        .prio-critical { background: var(--danger); }
        .daily-add { justify-self: start; min-height: 38px; font-size: var(--text-xs); }
        .daily-create { display: grid; gap: var(--space-3); padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-control); background: var(--surface-2); }
        .daily-create-grid { display: grid; gap: var(--space-3); }
        .daily-field { min-width: 0; }
        .daily-empty { font-size: var(--text-sm); }
        .daily-error { font-size: var(--text-sm); color: var(--danger); }
        @media (min-width: 640px) { .daily-create-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      `}</style>
    </div>
  );
}
