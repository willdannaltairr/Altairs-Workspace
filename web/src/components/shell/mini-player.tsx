"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Music2, Play, X } from "lucide-react";

type NowPlaying = { id: string; title: string; type: string; percent: number | null } | null;

const DISMISS_KEY = "altair-mini-dismissed";

function subscribeStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

/** Mini player global: media yang sedang dilanjutkan (dari /api/notch). */
export function MiniPlayer() {
  const t = useTranslations("media");
  const [nowPlaying, setNowPlaying] = useState<NowPlaying>(null);
  const dismissedSaved = useSyncExternalStore(
    subscribeStorage,
    () => {
      try {
        return localStorage.getItem(DISMISS_KEY);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const [dismissedOverride, setDismissedOverride] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/notch", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { nowPlaying: NowPlaying };
        if (!cancelled) setNowPlaying(data.nowPlaying);
      } catch {
        // Bar mini hilang diam-diam saat jaringan bermasalah.
      }
    }
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  if (!nowPlaying) return null;
  // Sembunyikan sampai media berubah sejak terakhir ditutup.
  const dismissedId = dismissedOverride ?? dismissedSaved;
  if (dismissedId !== null && dismissedId === nowPlaying.id) return null;

  function dismiss(id: string) {
    try {
      localStorage.setItem(DISMISS_KEY, id);
    } catch {
      // Override sesi di bawah tetap berlaku.
    }
    setDismissedOverride(id);
    setNowPlaying(null);
  }

  return (
    <div className="mini-player" role="region" aria-label={t("miniTitle")}>
      <Music2 size={16} aria-hidden="true" className="mini-icon" />
      <Link href="/library" className="mini-main" title={nowPlaying.title}>
        <span className="mini-title">{nowPlaying.title}</span>
        <span className="muted mini-sub">
          {t("continue")} · {nowPlaying.type}
          {nowPlaying.percent != null ? ` · ${Math.round(nowPlaying.percent)}%` : ""}
        </span>
      </Link>
      {nowPlaying.percent != null ? (
        <span className="mini-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.max(0, nowPlaying.percent))}%` }} /></span>
      ) : null}
      <Link href="/library" className="mini-play" aria-label={t("continue")}>
        <Play size={15} aria-hidden="true" />
      </Link>
      <button type="button" className="mini-close" onClick={() => dismiss(nowPlaying.id)} aria-label={t("miniDismiss")}>
        <X size={14} aria-hidden="true" />
      </button>
      <style>{`
        .mini-player {
          position: fixed;
          left: 50%; transform: translateX(-50%);
          bottom: calc(84px + env(safe-area-inset-bottom));
          z-index: 36;
          display: flex; align-items: center; gap: var(--space-3);
          width: min(94vw, 520px);
          padding: var(--space-2) var(--space-3);
          border: 1px solid var(--border); border-radius: 999px;
          background: color-mix(in srgb, var(--surface) 92%, transparent);
          backdrop-filter: blur(16px);
          box-shadow: 0 14px 36px rgb(0 0 0 / 0.25);
        }
        .mini-icon { color: var(--accent); flex: 0 0 auto; }
        .mini-main { display: grid; flex: 1; min-width: 0; color: var(--fg); text-decoration: none; }
        .mini-title { font-size: var(--text-sm); font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .mini-sub { font-size: var(--text-xs); }
        .mini-bar { position: absolute; left: var(--space-5, 20px); right: var(--space-5, 20px); bottom: 6px; height: 3px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
        .mini-bar span { display: block; height: 100%; background: var(--accent); }
        .mini-play {
          display: grid; place-items: center; width: 38px; height: 38px; flex: 0 0 38px;
          border-radius: 999px; background: var(--accent); color: var(--on-accent); text-decoration: none;
        }
        .mini-close {
          display: grid; place-items: center; width: 32px; height: 32px; flex: 0 0 32px;
          border-radius: 999px; border: none; background: transparent; color: var(--muted); cursor: pointer;
        }
        .mini-close:hover { color: var(--fg); background: var(--surface-2); }
        @media (min-width: 1024px) {
          .mini-player { left: auto; right: var(--space-6); transform: none; bottom: var(--space-6); }
        }
      `}</style>
    </div>
  );
}
