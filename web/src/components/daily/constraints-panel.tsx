"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { logConstraintAction, createConstraintAction, type ActionResult } from "@/lib/daily-actions";
import { DOMAINS, type ConstraintRow } from "@/lib/daily-types";

export function ConstraintsPanel({ constraints }: { constraints: ConstraintRow[] }) {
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

  async function submitLog(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(logConstraintAction(new FormData(event.currentTarget)));
  }

  async function submitCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(createConstraintAction(new FormData(event.currentTarget)), () => event.currentTarget.reset());
  }

  return (
    <div className="constraints-panel">
      {constraints.length === 0 ? (
        <p className="muted daily-empty">{t("emptyList")}</p>
      ) : (
        <ul className="daily-rows">
          {constraints.map((item) => {
            const pct = item.loggedDays7 > 0 ? Math.round((100 * item.metDays7) / item.loggedDays7) : null;
            return (
              <li key={item.id} className="daily-row">
                <span className="daily-row-main">
                  <span className="daily-row-title">
                    {item.name}
                    {item.hard ? <span className="daily-hard"> · keras</span> : null}
                  </span>
                  <span className="muted daily-row-sub">
                    {item.kind === "limit" ? "≤" : "≥"} {item.limitValue} {item.metric} ·{" "}
                    {t("compliance7", { met: item.metDays7, total: item.loggedDays7 })}
                    {pct !== null ? ` (${pct}%)` : ""}
                  </span>
                </span>
                {item.todayMet === null ? (
                  <span className="daily-badge">{t("notLogged")}</span>
                ) : (
                  <span className={`daily-badge${item.todayMet ? " daily-met" : " daily-missed"}`}>
                    {item.todayMet ? t("metBadge") : t("missedBadge")}
                  </span>
                )}
                <form className="constraint-form" onSubmit={submitLog}>
                  <input type="hidden" name="constraintId" value={item.id} />
                  <input
                    name="value"
                    type="number"
                    min={0}
                    step="any"
                    className="field constraint-input"
                    defaultValue={item.todayValue ?? ""}
                    aria-label={`${t("logValueLabel")}: ${item.name}`}
                    placeholder={String(item.limitValue)}
                  />
                  <button type="submit" className="btn btn-ghost constraint-btn" disabled={pending}>
                    {t("save")}
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      )}

      <button type="button" className="btn btn-ghost daily-add" onClick={() => setShowCreate((v) => !v)} aria-expanded={showCreate}>
        <Plus size={14} aria-hidden="true" /> {t("addNew")} {nav("constraints")}
      </button>

      {showCreate ? (
        <form className="daily-create" onSubmit={submitCreate}>
          <div className="daily-field">
            <label className="label" htmlFor="constraint-name">{t("cName")}</label>
            <input id="constraint-name" name="name" className="field" required maxLength={120} />
          </div>
          <div className="daily-create-grid">
            <div className="daily-field">
              <label className="label" htmlFor="constraint-kind">{t("limitLabel")}</label>
              <select id="constraint-kind" name="kind" className="field" defaultValue="limit">
                <option value="limit">{t("limitLabel")}</option>
                <option value="minimum">{t("minimumLabel")}</option>
              </select>
            </div>
            <div className="daily-field">
              <label className="label" htmlFor="constraint-metric">Metrik</label>
              <select id="constraint-metric" name="metric" className="field" defaultValue="minutes">
                {["minutes", "hours", "pages", "count", "sessions", "boolean"].map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className="daily-field">
              <label className="label" htmlFor="constraint-limit">Limit</label>
              <input id="constraint-limit" name="limitValue" type="number" min={0} step="any" className="field" required />
            </div>
            <div className="daily-field">
              <label className="label" htmlFor="constraint-domain">Domain</label>
              <select id="constraint-domain" name="domain" className="field" defaultValue="mind">
                {DOMAINS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={pending}>{t("create")}</button>
        </form>
      ) : null}

      {error ? <p className="daily-error" role="alert">{error}</p> : null}

      <style>{`
        .constraints-panel { display: grid; gap: var(--space-4); }
        .daily-rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .daily-row {
          display: flex; align-items: center; gap: var(--space-3); flex-wrap: wrap;
          padding: var(--space-2) 0;
          border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
          font-size: var(--text-sm);
        }
        .daily-row:last-child { border-bottom: none; }
        .daily-row-main { display: grid; flex: 1; min-width: 160px; }
        .daily-row-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .daily-row-sub { font-size: var(--text-xs); }
        .daily-hard { color: var(--danger); font-size: var(--text-xs); }
        .daily-badge { font-size: var(--text-xs); color: var(--muted); white-space: nowrap; }
        .daily-met { color: var(--success); }
        .daily-missed { color: var(--danger); }
        .constraint-form { display: flex; gap: var(--space-2); align-items: center; }
        .constraint-input { width: 96px; min-height: 38px; }
        .constraint-btn { min-height: 38px; font-size: var(--text-xs); }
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
