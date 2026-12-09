"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCheck, Plus, Trash2 } from "lucide-react";
import { createReminderAction, deleteReminderAction } from "@/lib/notifications-actions";
import { PushButton } from "@/components/pwa/push-button";
import type { NotificationRow } from "@/lib/notifications-data";
import type { ReminderRow } from "@/lib/reminders";

const BYDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;

export function NotificationsPanel({ notifications, reminders }: { notifications: NotificationRow[]; reminders: ReminderRow[] }) {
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

  async function markAllRead() {
    startTransition(async () => {
      await fetch("/api/notifications", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => undefined);
      router.refresh();
    });
  }

  return (
    <div className="notif-wrap">
      <div className="notif-top">
        <PushButton />
        {notifications.some((n) => !n.read) ? (
          <button type="button" className="btn btn-ghost inline-btn" disabled={pending} onClick={() => void markAllRead()}>
            <CheckCheck size={14} aria-hidden="true" /> {t("markAllRead")}
          </button>
        ) : null}
      </div>

      <section aria-label={t("notifications")}>
        {notifications.length === 0 ? (
          <p className="muted notif-empty">{t("noNotifications")}</p>
        ) : (
          <ul className="notif-list">
            {notifications.map((n) => (
              <li key={n.id} className={`notif-row${n.read ? "" : " notif-unread"}`}>
                <span className="notif-main">
                  <strong>{n.title}</strong>
                  {n.body ? <span className="muted">{n.body}</span> : null}
                  <span className="muted notif-meta">{n.kind} · {n.createdAt.slice(0, 16).replace("T", " ")}</span>
                </span>
                {n.url ? <a className="notif-open" href={n.url}>{t("openLink")} →</a> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label={t("reminders")}>
        <h2 className="sec-title">{t("reminders")}</h2>
        {reminders.length === 0 ? (
          <p className="muted notif-empty">{d("emptyList")}</p>
        ) : (
          <ul className="notif-list">
            {reminders.map((r) => (
              <li key={r.id} className="notif-row">
                <span className="notif-main">
                  <strong>{r.title}</strong>
                  <span className="muted notif-meta">{r.rrule} · {r.channel} · → {r.nextRunAt.slice(0, 16).replace("T", " ")}</span>
                </span>
                <button type="button" className="notif-del" disabled={pending} onClick={() => run(deleteReminderAction(r.id))} aria-label={`${t("deleteReminder")} ${r.title}`}>
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <form className="create-box" onSubmit={(e) => { e.preventDefault(); run(createReminderAction(new FormData(e.currentTarget)), () => e.currentTarget.reset()); }}>
          <h3 className="create-title">{t("newReminder")}</h3>
          <input name="title" className="field" placeholder={t("reminderTitle")} aria-label={t("reminderTitle")} required maxLength={200} />
          <div className="reminder-row">
            <input name="time" type="time" className="field" required aria-label={t("timeLabel")} />
            <select name="freq" className="field" defaultValue="daily" aria-label={t("freq")}>
              <option value="daily">daily</option>
              <option value="weekly">weekly</option>
              <option value="monthly">monthly</option>
            </select>
            <input name="byMonthDay" type="number" min={1} max={31} className="field" placeholder={t("monthDay")} aria-label={t("monthDay")} />
          </div>
          <fieldset className="byday-fieldset">
            <legend className="label">BYDAY</legend>
            <div className="byday-row">
              {BYDAYS.map((day) => (
                <label key={day} className="byday-label"><input type="checkbox" name="byday" value={day} /> {day}</label>
              ))}
            </div>
          </fieldset>
          <input name="body" className="field" placeholder={t("body")} aria-label={t("body")} maxLength={500} />
          <input name="url" className="field" placeholder="/today" aria-label="URL" maxLength={300} />
          <button type="submit" className="btn btn-primary inline-btn" disabled={pending}><Plus size={13} aria-hidden="true" /> {t("newReminder")}</button>
        </form>
      </section>

      <section aria-label={t("exportData")}>
        <h2 className="sec-title">{t("exportData")}</h2>
        <p className="muted export-hint">{t("exportHint")}</p>
        <div className="export-actions">
          <a className="btn btn-ghost inline-btn" href="/api/export" download>JSON</a>
          <a className="btn btn-ghost inline-btn" href="/api/export?format=csv&table=transactions" download>CSV · transactions</a>
          <a className="btn btn-ghost inline-btn" href="/api/export?format=csv&table=habit_logs" download>CSV · habit_logs</a>
          <a className="btn btn-ghost inline-btn" href="/api/export?format=csv&table=journal_entries" download>CSV · journal_entries</a>
        </div>
      </section>

      {error ? <p className="daily-error" role="alert">{error}</p> : null}

      <style>{`
        .notif-wrap { display: grid; gap: var(--space-6); }
        .notif-top { display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: center; justify-content: space-between; }
        .sec-title { font-size: 1.125rem; margin-bottom: var(--space-3); }
        .notif-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .notif-row { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-3); border: 1px solid var(--border); border-radius: var(--radius-control); background: var(--surface); font-size: var(--text-sm); }
        .notif-unread { border-color: color-mix(in srgb, var(--accent) 55%, var(--border)); }
        .notif-main { display: grid; flex: 1; min-width: 0; gap: 1px; }
        .notif-meta { font-size: var(--text-xs); }
        .notif-open { color: var(--accent); font-size: var(--text-xs); text-decoration: none; flex: 0 0 auto; }
        .notif-del { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 9px; border: 1px solid var(--border); background: var(--surface); color: var(--muted); cursor: pointer; flex: 0 0 auto; }
        .notif-del:hover { color: var(--danger); }
        .notif-empty { font-size: var(--text-sm); }
        .inline-btn { min-height: 38px; font-size: var(--text-xs); }
        .create-box { display: grid; gap: var(--space-2); padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); max-width: 640px; margin-top: var(--space-4); }
        .create-title { font-size: 1rem; }
        .reminder-row { display: grid; gap: var(--space-2); }
        .byday-fieldset { border: 1px solid var(--border); border-radius: var(--radius-control); padding: var(--space-3); margin: 0; }
        .byday-row { display: flex; flex-wrap: wrap; gap: var(--space-3); font-size: var(--text-sm); }
        .byday-label { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
        .export-actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
        .export-actions a { text-decoration: none; }
        .export-hint { font-size: var(--text-xs); margin-bottom: var(--space-3); }
        .daily-error { font-size: var(--text-sm); color: var(--danger); }
        @media (min-width: 640px) { .reminder-row { grid-template-columns: 1fr 1fr 1fr; } }
      `}</style>
    </div>
  );
}
