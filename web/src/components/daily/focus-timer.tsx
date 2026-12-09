"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Pause, Play, RotateCcw } from "lucide-react";
import { logFocusAction } from "@/lib/daily-actions";
import type { TaskRow } from "@/lib/daily-types";

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function FocusTimer({ tasks }: { tasks: TaskRow[] }) {
  const t = useTranslations("daily");
  const notch = useTranslations("notch");
  const router = useRouter();
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [taskId, setTaskId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    intervalRef.current = window.setInterval(() => setElapsed((v) => v + 1), 1000);
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [running]);

  function finish() {
    const minutes = Math.max(1, Math.floor(elapsed / 60));
    const form = new FormData();
    if (taskId) form.set("taskId", taskId);
    form.set("minutes", String(minutes));
    startTransition(async () => {
      const result = await logFocusAction(form);
      if (result.status === "error") {
        setMessage(result.code === "db" ? t("dbErrorMsg") : t("invalidMsg"));
      } else {
        setMessage(null);
        setRunning(false);
        setElapsed(0);
        router.refresh();
      }
    });
  }

  return (
    <div className="focus-timer">
      <div className="focus-clock" aria-live="off">{formatClock(elapsed)}</div>
      <div className="focus-controls">
        <button
          type="button"
          className="btn btn-primary focus-btn"
          onClick={() => setRunning((v) => !v)}
          aria-label={running ? notch("pause") : notch("start")}
        >
          {running ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
          {running ? notch("pause") : notch("start")}
        </button>
        <button
          type="button"
          className="btn btn-ghost focus-btn"
          onClick={() => { setRunning(false); setElapsed(0); }}
          aria-label={notch("reset")}
        >
          <RotateCcw size={14} aria-hidden="true" /> {notch("reset")}
        </button>
      </div>
      <label className="daily-field focus-task">
        <span className="label">{t("focus")}</span>
        <select className="field" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
          <option value="">{t("noTaskOption")}</option>
          {tasks.map((task) => (
            <option key={task.id} value={task.id}>{task.title}</option>
          ))}
        </select>
      </label>
      <button type="button" className="btn btn-ghost focus-btn" disabled={pending || elapsed < 60} onClick={finish}>
        {t("finishLog")} ({Math.max(1, Math.floor(elapsed / 60))}{t("minutesShort")})
      </button>
      {message ? <p className="daily-error" role="alert">{message}</p> : null}

      <style>{`
        .focus-timer { display: grid; gap: var(--space-3); justify-items: start; }
        .focus-clock { font-family: var(--font-display); font-size: 2rem; font-variant-numeric: tabular-nums; line-height: 1; }
        .focus-controls { display: flex; gap: var(--space-2); flex-wrap: wrap; }
        .focus-btn { min-height: 38px; font-size: var(--text-xs); }
        .focus-task { width: 100%; max-width: 320px; }
        .daily-error { font-size: var(--text-sm); color: var(--danger); }
      `}</style>
    </div>
  );
}
