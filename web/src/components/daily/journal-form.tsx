"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { saveJournalAction, type ActionResult } from "@/lib/daily-actions";
import { DOMAINS, type JournalRow } from "@/lib/daily-types";

type FormState = ActionResult | { status: "idle" };

async function action(_prev: FormState, formData: FormData): Promise<FormState> {
  return saveJournalAction(formData);
}

export function JournalForm({ today }: { today: JournalRow | null }) {
  const t = useTranslations("daily");
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, { status: "idle" });

  return (
    <form action={formAction} className="journal-form">
      <div className="journal-grid">
        <div className="daily-field">
          <label className="label" htmlFor="journal-mood">{t("moodLabel")}</label>
          <select id="journal-mood" name="mood" className="field" defaultValue={today?.mood ?? ""}>
            <option value="">—</option>
            {[1, 2, 3, 4, 5].map((n) => (<option key={n} value={n}>{n}</option>))}
          </select>
        </div>
        <div className="daily-field">
          <label className="label" htmlFor="journal-energy">{t("energyLabel")}</label>
          <select id="journal-energy" name="energy" className="field" defaultValue={today?.energy ?? ""}>
            <option value="">—</option>
            {[1, 2, 3, 4, 5].map((n) => (<option key={n} value={n}>{n}</option>))}
          </select>
        </div>
        <div className="daily-field">
          <label className="label" htmlFor="journal-gratitude">{t("gratitude")}</label>
          <input id="journal-gratitude" name="gratitude" className="field" defaultValue={today?.gratitude ?? ""} />
        </div>
        <div className="daily-field">
          <label className="label" htmlFor="journal-win">{t("winDay")}</label>
          <input id="journal-win" name="win" className="field" defaultValue={today?.win ?? ""} />
        </div>
        <div className="daily-field">
          <label className="label" htmlFor="journal-lesson">{t("lessonDay")}</label>
          <input id="journal-lesson" name="lesson" className="field" defaultValue={today?.lesson ?? ""} />
        </div>
        <div className="daily-field">
          <label className="label" htmlFor="journal-tomorrow">{t("tomorrowPlan")}</label>
          <input id="journal-tomorrow" name="tomorrow" className="field" defaultValue={today?.tomorrow ?? ""} />
        </div>
      </div>

      <div className="daily-field">
        <label className="label" htmlFor="journal-free">{t("freeText")}</label>
        <textarea id="journal-free" name="freeText" className="field journal-textarea" rows={5} defaultValue={today?.freeText ?? ""} />
      </div>

      <fieldset className="journal-scores">
        <legend className="label">{t("scoresHint")}</legend>
        <div className="journal-score-grid">
          {DOMAINS.map((domain) => (
            <div key={domain} className="daily-field">
              <label className="label" htmlFor={`score-${domain}`}>{domain}</label>
              <input
                id={`score-${domain}`}
                name={`score-${domain}`}
                type="number"
                min={1}
                max={10}
                className="field"
                defaultValue={today?.scores?.[domain] ?? ""}
              />
            </div>
          ))}
        </div>
      </fieldset>

      <div className="journal-actions">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "..." : t("saveJournal")}
        </button>
        <p className="journal-status" role="status" aria-live="polite">
          {state.status === "ok" ? t("journalSaved") : null}
          {state.status === "error" && state.code === "db" ? t("dbErrorMsg") : null}
          {state.status === "error" && state.code === "invalid" ? t("invalidMsg") : null}
        </p>
      </div>

      <style>{`
        .journal-form { display: grid; gap: var(--space-4); }
        .journal-grid { display: grid; gap: var(--space-3); }
        .journal-textarea { min-height: 120px; padding: var(--space-3); resize: vertical; }
        .journal-scores { border: 1px solid var(--border); border-radius: var(--radius-control); padding: var(--space-4); margin: 0; }
        .journal-score-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
        .journal-actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); }
        .journal-status { font-size: var(--text-sm); color: var(--muted); }
        .daily-field { min-width: 0; }
        @media (min-width: 640px) {
          .journal-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .journal-score-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
        }
        @media (min-width: 1024px) {
          .journal-score-grid { grid-template-columns: repeat(7, minmax(0, 1fr)); }
        }
      `}</style>
    </form>
  );
}
