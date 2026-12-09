"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, FolderKanban, Plus } from "lucide-react";
import {
  createProjectAction,
  setProjectProgressAction,
  addProjectMilestoneAction,
  addProjectUpdateAction,
  toggleMilestoneAction,
} from "@/lib/life-actions";
import type { GoalRow, ProjectRow } from "@/lib/life";

export function ProjectsPanel({ projects, goals }: { projects: ProjectRow[]; goals: GoalRow[] }) {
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

  return (
    <div className="projects-wrap">
      {projects.length === 0 ? (
        <p className="muted empty">{d("emptyList")}</p>
      ) : (
        <div className="project-grid">
          {projects.map((project) => (
            <article key={project.id} className="project-card">
              <header className="project-head">
                <h3 className="project-name">
                  <FolderKanban size={16} aria-hidden="true" className="project-icon" /> {project.name}
                </h3>
                <span className="muted project-status">{project.status} · {project.progress}%</span>
              </header>
              {project.goalTitle ? <p className="muted project-goal">Goal: {project.goalTitle}</p> : null}
              {project.description ? <p className="project-desc">{project.description}</p> : null}
              <div className="progress" role="progressbar" aria-valuenow={project.progress} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${project.progress}%` }} />
              </div>
              <div className="goal-actions">
                {[0, 25, 50, 75, 100].map((v) => (
                  <button key={v} type="button" className={`chip${project.progress === v ? " chip-active" : ""}`} disabled={pending} onClick={() => run(setProjectProgressAction(project.id, v))} aria-pressed={project.progress === v}>
                    {v}%
                  </button>
                ))}
              </div>
              {(project.repoUrl || project.siteUrl) ? (
                <p className="project-links">
                  {project.repoUrl ? <a href={project.repoUrl} target="_blank" rel="noreferrer">Repo ↗</a> : null}
                  {project.siteUrl ? <a href={project.siteUrl} target="_blank" rel="noreferrer">Site ↗</a> : null}
                </p>
              ) : null}

              {project.milestones.length > 0 ? (
                <ul className="milestone-list">
                  {project.milestones.map((m) => (
                    <li key={m.id} className="milestone-row">
                      <button
                        type="button"
                        className={`habit-check${m.done ? " habit-check-done" : ""}`}
                        disabled={pending}
                        onClick={() => run(toggleMilestoneAction("project", m.id, !m.done))}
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
                  run(addProjectMilestoneAction(new FormData(e.currentTarget)), () => e.currentTarget.reset());
                }}
              >
                <input type="hidden" name="projectId" value={project.id} />
                <input name="title" className="field inline-input" placeholder={t("milestone")} aria-label={t("milestone")} required maxLength={300} />
                <input name="dueDate" type="date" className="field inline-date" aria-label={t("dueDate")} />
                <button type="submit" className="btn btn-ghost inline-btn" disabled={pending}><Plus size={13} aria-hidden="true" /> {t("milestone")}</button>
              </form>

              {project.updates.length > 0 ? (
                <ul className="update-list">
                  {project.updates.map((u) => (
                    <li key={u.id}>
                      <strong>{u.date}</strong> — {u.summary}
                      {u.progress != null ? <span className="muted"> ({u.progress}%)</span> : null}
                      {u.blockers ? <span className="update-blocker"> · {t("blockers")}: {u.blockers}</span> : null}
                    </li>
                  ))}
                </ul>
              ) : null}

              <form
                className="update-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(addProjectUpdateAction(new FormData(e.currentTarget)), () => e.currentTarget.reset());
                }}
              >
                <input type="hidden" name="projectId" value={project.id} />
                <input name="summary" className="field inline-input" placeholder={t("updateSummary")} aria-label={t("updateSummary")} required maxLength={2000} />
                <input name="progress" type="number" min={0} max={100} className="field inline-pct" placeholder="%" aria-label={t("progress")} />
                <input name="blockers" className="field inline-input" placeholder={t("blockers")} aria-label={t("blockers")} maxLength={2000} />
                <button type="submit" className="btn btn-primary inline-btn" disabled={pending}>{t("addUpdate")}</button>
              </form>
            </article>
          ))}
        </div>
      )}

      <form
        className="create-box"
        onSubmit={(e) => {
          e.preventDefault();
          run(createProjectAction(new FormData(e.currentTarget)), () => e.currentTarget.reset());
        }}
      >
        <h3 className="create-title">{t("newProject")}</h3>
        <input name="name" className="field" placeholder={t("projectName")} aria-label={t("projectName")} required maxLength={300} />
        <textarea name="description" className="field create-textarea" placeholder={t("description")} aria-label={t("description")} rows={2} maxLength={2000} />
        <div className="create-row">
          <select name="goalId" className="field" defaultValue="" aria-label={t("parentGoal")}>
            <option value="">— Goal</option>
            {goals.map((g) => (<option key={g.id} value={g.id}>{g.title}</option>))}
          </select>
          <input name="repoUrl" className="field" placeholder="Repo URL" aria-label="Repo URL" />
          <input name="siteUrl" className="field" placeholder="Site URL" aria-label="Site URL" />
        </div>
        <button type="submit" className="btn btn-primary inline-btn" disabled={pending}>{d("create")}</button>
      </form>

      {error ? <p className="daily-error" role="alert">{error}</p> : null}

      <style>{`
        .projects-wrap { display: grid; gap: var(--space-5, 20px); }
        .empty { font-size: var(--text-sm); }
        .project-grid { display: grid; gap: var(--space-4); }
        .project-card { display: grid; gap: var(--space-3); padding: var(--space-5, 20px); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); }
        .project-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: var(--space-2); }
        .project-name { display: flex; align-items: center; gap: var(--space-2); font-size: 1.125rem; }
        .project-icon { color: var(--accent); }
        .project-status, .project-goal { font-size: var(--text-xs); }
        .project-desc { font-size: var(--text-sm); margin: 0; }
        .progress { height: 6px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
        .progress span { display: block; height: 100%; background: var(--accent); border-radius: inherit; }
        .goal-actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
        .chip {
          display: inline-flex; align-items: center; min-height: 30px; padding: 0 var(--space-3);
          border: 1px solid var(--border); border-radius: 999px; background: transparent;
          color: var(--muted); font-size: var(--text-xs); cursor: pointer; font-family: var(--font-body);
        }
        .chip-active { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 55%, var(--border)); }
        .project-links { display: flex; gap: var(--space-3); font-size: var(--text-xs); margin: 0; }
        .project-links a { color: var(--accent); }
        .milestone-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .milestone-row { display: flex; align-items: center; gap: var(--space-2); font-size: var(--text-sm); padding: var(--space-1) 0; }
        .milestone-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .habit-check {
          display: grid; place-items: center; width: 30px; height: 30px; flex: 0 0 30px;
          border-radius: 8px; border: 1px solid var(--border); background: var(--surface);
          color: var(--bg); cursor: pointer;
        }
        .habit-check-done { background: var(--success); border-color: var(--success); }
        .update-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-1); font-size: var(--text-sm); }
        .update-blocker { color: var(--danger); }
        .inline-form, .update-form { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; }
        .inline-input { flex: 1; min-width: 150px; min-height: 38px; }
        .inline-date, .inline-pct { min-height: 38px; }
        .inline-pct { width: 76px; }
        .inline-btn { min-height: 38px; font-size: var(--text-xs); }
        .create-box { display: grid; gap: var(--space-2); padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); max-width: 680px; }
        .create-title { font-size: 1rem; }
        .create-textarea { padding: var(--space-3); resize: vertical; }
        .create-row { display: grid; gap: var(--space-2); }
        .daily-error { font-size: var(--text-sm); color: var(--danger); }
        @media (min-width: 640px) { .create-row { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
        @media (min-width: 1024px) { .project-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      `}</style>
    </div>
  );
}
