"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ListChecks, Music2, Pause, Play, RotateCcw, Timer, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

type NotchData = {
  db: boolean;
  nextTask: { id: string; title: string; priority: string; domain: string } | null;
  nowPlaying: { id: string; title: string; type: string; percent: number | null } | null;
};

const HIDDEN_KEY = "altair-notch-hidden";
const FOCUS_SECONDS = 25 * 60;

function subscribeStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function NotchBar() {
  const t = useTranslations("notch");
  const hiddenSaved = useSyncExternalStore(
    subscribeStorage,
    () => {
      try {
        return localStorage.getItem(HIDDEN_KEY);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const [hiddenOverride, setHiddenOverride] = useState<boolean | null>(null);
  const hidden = hiddenOverride ?? hiddenSaved === "1";

  const [data, setData] = useState<NotchData | null>(null);
  const [remaining, setRemaining] = useState(FOCUS_SECONDS);
  const [running, setRunning] = useState(false);
  const intervalRef = useRef<number | null>(null);
  const remainingRef = useRef(FOCUS_SECONDS);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/notch", { cache: "no-store" });
        if (!response.ok) return;
        const json = (await response.json()) as NotchData;
        if (!cancelled) setData(json);
      } catch {
        // Notch tetap berguna sebagai timer walau data gagal dimuat.
      }
    }
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    intervalRef.current = window.setInterval(() => {
      const next = Math.max(0, remainingRef.current - 1);
      remainingRef.current = next;
      setRemaining(next);
      if (next === 0) setRunning(false);
    }, 1000);
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [running]);

  function setHidden(next: boolean) {
    try {
      localStorage.setItem(HIDDEN_KEY, next ? "1" : "0");
    } catch {
      // Override di bawah tetap berlaku untuk sesi ini.
    }
    setHiddenOverride(next);
  }

  function resetTimer() {
    setRunning(false);
    remainingRef.current = FOCUS_SECONDS;
    setRemaining(FOCUS_SECONDS);
  }

  if (hidden) {
    return (
      <>
        <button type="button" className="notch-reopen" onClick={() => setHidden(false)} aria-label={t("show")} title={t("show")}>
          <Timer size={15} aria-hidden="true" />
        </button>
        <style>{`
          .notch-reopen {
            position: fixed;
            top: calc(64px + env(safe-area-inset-top));
            right: var(--space-3);
            z-index: 35;
            display: grid;
            place-items: center;
            width: 36px;
            height: 36px;
            border-radius: 999px;
            border: 1px solid var(--border);
            background: color-mix(in srgb, var(--surface) 88%, transparent);
            backdrop-filter: blur(14px);
            color: var(--muted);
            cursor: pointer;
          }
          .notch-reopen:hover { color: var(--fg); }
        `}</style>
      </>
    );
  }

  return (
    <div className="notch" role="region" aria-label={t("label")}>
      <div className="notch-focus" aria-label={t("focus")}>
        <Timer size={14} aria-hidden="true" className="notch-icon" />
        <span className="notch-clock">{formatClock(remaining)}</span>
        <button
          type="button"
          className="notch-btn"
          onClick={() => setRunning((value) => !value)}
          aria-label={running ? t("pause") : t("start")}
          title={`${running ? t("pause") : t("start")} · ${t("minutes25")}`}
        >
          {running ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
        </button>
        <button type="button" className="notch-btn" onClick={resetTimer} aria-label={t("reset")} title={t("reset")}>
          <RotateCcw size={13} aria-hidden="true" />
        </button>
      </div>

      <span className="notch-sep" aria-hidden="true" />

      <Link href="/today" className="notch-item" title={data?.nextTask?.title ?? t("noTask")}>
        <ListChecks size={14} aria-hidden="true" className="notch-icon" />
        <span className="notch-label">{t("nextTask")}</span>
        <span className="notch-value">{data?.nextTask?.title ?? t("noTask")}</span>
      </Link>

      <span className="notch-sep" aria-hidden="true" />

      <Link href="/library" className="notch-item" title={data?.nowPlaying?.title ?? t("nothingPlaying")}>
        <Music2 size={14} aria-hidden="true" className="notch-icon" />
        <span className="notch-label">{t("nowPlaying")}</span>
        <span className="notch-value">{data?.nowPlaying?.title ?? t("nothingPlaying")}</span>
      </Link>

      <button type="button" className="notch-btn notch-dismiss" onClick={() => setHidden(true)} aria-label={t("dismiss")} title={t("dismiss")}>
        <X size={13} aria-hidden="true" />
      </button>

      <style>{`
        .notch {
          position: fixed;
          top: calc(64px + env(safe-area-inset-top));
          left: 50%;
          transform: translateX(-50%);
          z-index: 35;
          display: flex;
          flex-wrap: nowrap;
          justify-content: center;
          align-items: center;
          gap: var(--space-2) var(--space-3);
          max-width: min(94vw, 760px);
          padding: var(--space-2) var(--space-3);
          border: 1px solid var(--border);
          border-radius: 999px;
          background: color-mix(in srgb, var(--surface) 88%, transparent);
          backdrop-filter: blur(16px);
          box-shadow: 0 12px 32px rgb(0 0 0 / 0.22);
          font-size: var(--text-xs);
          animation: notchDrop var(--duration-overlay) var(--ease-out) both;
        }
        @keyframes notchDrop {
          from { opacity: 0; transform: translate(-50%, -8px); }
        }
        .notch-focus, .notch-item {
          display: inline-flex;
          align-items: center;
          gap: var(--space-2);
          min-width: 0;
        }
        .notch-item { color: var(--fg); text-decoration: none; }
        .notch-item:hover .notch-value { color: var(--accent); }
        .notch-icon { color: var(--accent); flex: 0 0 auto; }
        .notch-clock { font-variant-numeric: tabular-nums; font-weight: 600; min-width: 44px; text-align: center; }
        .notch-label { color: var(--muted); }
        .notch-value {
          max-width: 180px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .notch-sep { width: 1px; height: 16px; background: var(--border); flex: 0 0 auto; }
        .notch-btn {
          display: grid;
          place-items: center;
          width: 26px;
          height: 26px;
          border-radius: 999px;
          border: 1px solid transparent;
          background: transparent;
          color: var(--muted);
          cursor: pointer;
          flex: 0 0 auto;
        }
        .notch-btn:hover { background: var(--surface-2); color: var(--fg); }
        .notch-dismiss { margin-left: var(--space-1); }
        @media (max-width: 640px) {
          /* Satu baris di mobile: label disembunyikan dan item musik dilepas
             agar pill tidak membungkus jadi 3 baris dan menutupi judul halaman.
             Judul lengkap tetap di tooltip (atribut title). */
          .notch { max-width: 96vw; }
          .notch-label { display: none; }
          .notch a[href="/library"] { display: none; }
          .notch-value { max-width: 34vw; }
          .notch-sep { display: none; }
        }
      `}</style>
    </div>
  );
}
