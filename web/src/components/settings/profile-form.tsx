"use client";

import { useActionState, useMemo } from "react";
import { useTranslations } from "next-intl";
import { saveProfileAction, type ProfileFormState } from "@/lib/profile-actions";
import type { Profile } from "@/lib/profile";
import { LOCALES, LOCALE_LABELS } from "@/i18n/config";

const initialState: ProfileFormState = { status: "idle" };

export function ProfileForm({ initial, dbAvailable }: { initial: Profile; dbAvailable: boolean }) {
  const t = useTranslations("settings");
  const [state, formAction, pending] = useActionState(saveProfileAction, initialState);
  const timezones = useMemo(
    () => (typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [initial.timezone]),
    [initial.timezone],
  );

  return (
    <article className="settings-card profile-card">
      <h2 className="settings-card-title">{t("profileTitle")}</h2>
      <p className="muted settings-note">{t("profileNote")}</p>

      <form action={formAction} className="profile-form">
        <div className="profile-field">
          <label className="label" htmlFor="profile-name">
            {t("displayName")}
          </label>
          <input id="profile-name" name="displayName" className="field" defaultValue={initial.displayName} required maxLength={80} />
        </div>

        <div className="profile-grid">
          <div className="profile-field">
            <label className="label" htmlFor="profile-timezone">
              {t("timezone")}
            </label>
            <select id="profile-timezone" name="timezone" className="field" defaultValue={initial.timezone}>
              {timezones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone.replace("_", " ")}
                </option>
              ))}
            </select>
          </div>
          <div className="profile-field">
            <label className="label" htmlFor="profile-locale">
              {t("language")}
            </label>
            <select id="profile-locale" name="locale" className="field" defaultValue={initial.locale}>
              {LOCALES.map((code) => (
                <option key={code} value={code}>
                  {LOCALE_LABELS[code]}
                </option>
              ))}
            </select>
          </div>
          <div className="profile-field">
            <label className="label" htmlFor="profile-sleep">
              {t("sleepTarget")}
            </label>
            <input id="profile-sleep" name="sleepTargetMinutes" type="number" min={60} max={1440} step={15} className="field" defaultValue={initial.sleepTargetMinutes} required />
          </div>
          <div className="profile-field">
            <label className="label" htmlFor="profile-meals">
              {t("mealsPerDay")}
            </label>
            <input id="profile-meals" name="mealsPerDay" type="number" min={1} max={6} step={1} className="field" defaultValue={initial.mealsPerDay} required />
          </div>
          <div className="profile-field">
            <label className="label" htmlFor="profile-water">
              {t("waterTarget")}
            </label>
            <input id="profile-water" name="waterTargetMl" type="number" min={250} max={10000} step={250} className="field" defaultValue={initial.waterTargetMl} required />
          </div>
        </div>

        <div className="profile-actions">
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? t("saving") : t("save")}
          </button>
          <p className="profile-status" role="status" aria-live="polite">
            {state.status === "saved" ? t("saved") : null}
            {state.status === "error" && state.kind === "unconfigured" ? t("saveErrorDb") : null}
            {state.status === "error" && state.kind !== "unconfigured" ? t("saveError") : null}
            {!dbAvailable && state.status === "idle" ? t("saveErrorDb") : null}
          </p>
        </div>
      </form>

      <style>{`
        .profile-form { display: grid; gap: var(--space-4); }
        .profile-grid { display: grid; gap: var(--space-4); }
        .profile-field { min-width: 0; }
        .profile-actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); }
        .profile-status { font-size: var(--text-sm); color: var(--muted); }
        @media (min-width: 640px) {
          .profile-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
      `}</style>
    </article>
  );
}
