"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Flame, Plus } from "lucide-react";
import { toggleHabitAction, setHabitValueAction, createHabitAction, type ActionResult } from "@/lib/daily-actions";
import { DOMAINS, type HabitRow } from "@/lib/daily-types";

const QUEUE_KEY = "altair-offline-habits";

function readQueue(): string[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function writeQueue(ids: string[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(ids));
  } catch {
    // Antrean sesi ini tetap ditangani state di bawah.
  }
}

export function HabitsPanel({ habits }: { habits: HabitRow[] }) {
  const t = useTranslations("daily");
  const nav = useTranslations("nav");
  const dash = useTranslations("dashboard");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [queuedCount, setQueuedCount] = useState(0);
  const life = useTranslations("life");

  // Kirim ulang centang habit yang tertunda saat kembali online (Fase 7).
  useEffect(() => {
    let cancelled = false;
    async function flush() {
      const queue = readQueue();
      if (!cancelled) setQueuedCount(queue.length);
      for (const habitId of [...queue]) {
        try {
          const result = await toggleHabitAction(habitId);
          if (result.status === "ok") {
            writeQueue(readQueue().filter((id) => id !== habitId));
          }
        } catch {
          break;
        }
      }
      if (!cancelled) {
        setQueuedCount(readQueue().length);
        if (queue.length > 0) router.refresh();
      }
    }
    void flush();
    function onOnline() {
      void flush();
    }
    window.addEventListener("online", onOnline);
    return () => {
      cancelled = true;
      window.removeEventListener("online", onOnline);
    };
  }, [router]);

  function toggleHabit(habitId: string) {
    startTransition(async () => {
      try {
        const result = await toggleHabitAction(habitId);
        if (result.status === "error" && result.code === "db") {
          writeQueue([...readQueue(), habitId]);
          setQueuedCount(readQueue().length);
          return;
        }
        setError(null);
        router.refresh();
      } catch {
        // Offline: antrekan, kirim saat online lagi.
        writeQueue([...readQueue(), habitId]);
        setQueuedCount(readQueue().length);
      }
    });
  }

  function run(promise: Promise<ActionResult>) {
    startTransition(async () => {
      const result = await promise;
      if (result.status === "error") {
        setError(result.code === "db" ? t("dbErrorMsg") : t("invalidMsg"));
      } else {
        setError(null);
        router.refresh();
      }
    });
  }

  async function submitValue(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(setHabitValueAction(new FormData(event.currentTarget)));
  }

  async function submitCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(createHabitAction(new FormData(event.currentTarget)));
  }

  return (
    <div className="habits-panel">
      {habits.length === 0 ? (
        <p className="muted daily-empty">{t("emptyList")}</p>
      ) : (
        <ul className="daily-rows">
          {habits.map((habit) => (
            <li key={habit.id} className="daily-row">
              <button
                type="button"
                className={`habit-check${habit.done ? " habit-check-done" : ""}`}
                disabled={pending}
                onClick={() => toggleHabit(habit.id)}
                aria-pressed={habit.done}
                aria-label={`${habit.done ? t("undo") : t("checkIn")}: ${habit.name}`}
              >
                {habit.done ? "✓" : ""}
              </button>
              <span className="daily-row-main">
                <span className="daily-row-title">{habit.name}</span>
                <span className="muted daily-row-sub">
                  {habit.domain} · {habit.kind} · {habit.metric}
                  {habit.unit ? ` · ${t("target")} ${habit.targetValue} ${habit.unit}` : ""}
                </span>
              </span>
              {habit.metric !== "boolean" ? (
                <form className="habit-value-form" onSubmit={submitValue}>
                  <input type="hidden" name="habitId" value={habit.id} />
                  <input
                    name="value"
                    type="number"
                    min={0}
                    step="any"
                    className="field habit-value-input"
                    defaultValue={habit.value > 0 ? habit.value : ""}
                    aria-label={`${t("setValue")}: ${habit.name}`}
                    placeholder={String(habit.targetValue)}
                  />
                  <button type="submit" className="btn btn-ghost habit-value-btn" disabled={pending}>
                    {t("setValue")}
                  </button>
                </form>
              ) : null}
              {habit.streak > 0 ? (
                <span className="daily-badge">
                  <Flame size={12} aria-hidden="true" /> {dash("dayStreak", { count: habit.streak })}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <button type="button" className="btn btn-ghost daily-add" onClick={() => setShowCreate((v) => !v)} aria-expanded={showCreate}>
        <Plus size={14} aria-hidden="true" /> {t("addNew")} {nav("habits")}
      </button>

      {showCreate ? (
        <form className="daily-create" onSubmit={submitCreate}>
          <div className="daily-field">
            <label className="label" htmlFor="habit-name">{t("habitName")}</label>
            <input id="habit-name" name="name" className="field" required maxLength={120} />
          </div>
          <div className="daily-create-grid">
            <div className="daily-field">
              <label className="label" htmlFor="habit-kind">{t("target")}</label>
              <select id="habit-kind" name="kind" className="field" defaultValue="build">
                <option value="build">{t("kindBuild")}</option>
                <option value="quit">{t("kindQuit")}</option>
              </select>
            </div>
            <div className="daily-field">
              <label className="label" htmlFor="habit-metric">Metrik</label>
              <select id="habit-metric" name="metric" className="field" defaultValue="boolean">
                <option value="boolean">{t("metricBoolean")}</option>
                <option value="count">{t("metricCount")}</option>
                <option value="minutes">{t("metricMinutes")}</option>
              </select>
            </div>
            <div className="daily-field">
              <label className="label" htmlFor="habit-target">{t("target")}</label>
              <input id="habit-target" name="targetValue" type="number" min={0} step="any" className="field" defaultValue={1} />
            </div>
            <div className="daily-field">
              <label className="label" htmlFor="habit-unit">{t("unit")}</label>
              <input id="habit-unit" name="unit" className="field" maxLength={20} />
            </div>
            <div className="daily-field">
              <label className="label" htmlFor="habit-domain">Domain</label>
              <select id="habit-domain" name="domain" className="field" defaultValue="body">
                {DOMAINS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={pending}>{t("create")}</button>
        </form>
      ) : null}

      {queuedCount > 0 ? (
        <p className="muted daily-queued" role="status">{life("offlineQueued", { count: queuedCount })}</p>
      ) : null}

      {error ? (
        <p className="daily-error" role="alert">{error}</p>
      ) : null}

      <style>{`
        .habits-panel { display: grid; gap: var(--space-4); }
        .daily-rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .daily-row {
          display: flex; align-items: center; gap: var(--space-3); flex-wrap: wrap;
          padding: var(--space-2) 0;
          border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
          font-size: var(--text-sm);
        }
        .daily-row:last-child { border-bottom: none; }
        .daily-row-main { display: grid; flex: 1; min-width: 140px; }
        .daily-row-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .daily-row-sub { font-size: var(--text-xs); }
        .daily-badge { display: inline-flex; align-items: center; gap: 4px; font-size: var(--text-xs); color: var(--muted); white-space: nowrap; }
        .habit-check {
          display: grid; place-items: center; width: 38px; height: 38px; flex: 0 0 38px;
          border-radius: 10px; border: 1px solid var(--border); background: var(--surface);
          color: var(--bg); font-size: 1rem; cursor: pointer;
        }
        .habit-check-done { background: var(--success); border-color: var(--success); }
        .habit-value-form { display: flex; gap: var(--space-2); align-items: center; }
        .habit-value-input { width: 84px; min-height: 38px; }
        .habit-value-btn { min-height: 38px; font-size: var(--text-xs); }
        .daily-add { justify-self: start; min-height: 38px; font-size: var(--text-xs); }
        .daily-create { display: grid; gap: var(--space-3); padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-control); background: var(--surface-2); }
        .daily-create-grid { display: grid; gap: var(--space-3); }
        .daily-field { min-width: 0; }
        .daily-empty { font-size: var(--text-sm); }
        .daily-queued { font-size: var(--text-xs); }
        .daily-error { font-size: var(--text-sm); color: var(--danger); }
        @media (min-width: 640px) { .daily-create-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      `}</style>
    </div>
  );
}
