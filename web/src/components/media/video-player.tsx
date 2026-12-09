"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { trackMediaAction } from "@/lib/media-actions";
import type { PlaySource } from "@/lib/media";

type TrackInfo = {
  type: string;
  provider: string;
  providerId: string;
  title: string;
  image: string | null;
  unit: number | null;
};

export type VideoSubtitle = { url: string; lang: string; label: string };

export function VideoPlayer({ sources, subtitles = [], track, startPercent }: { sources: PlaySource[]; subtitles?: VideoSubtitle[]; track: TrackInfo; startPercent?: number | null }) {
  const t = useTranslations("media");
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<{ destroy: () => void; levels?: Array<{ height?: number; bitrate?: number }> } | null>(null);
  const [sourceIdx, setSourceIdx] = useState(0);
  const [levels, setLevels] = useState<string[]>([]);
  const [levelIdx, setLevelIdx] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const lastSaveRef = useRef(0);
  const source = sources[sourceIdx];

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !source) return;
    let cancelled = false;
    setError(null);

    async function load() {
      if (!video || cancelled) return;
      if (source!.isM3U8) {
        const mod = await import("hls.js");
        const Hls = mod.default;
        if (!Hls.isSupported()) {
          video!.src = source!.url;
          return;
        }
        const hls = new Hls({ enableWorker: true });
        hlsRef.current = hls;
        hls.loadSource(source!.url);
        hls.attachMedia(video!);
        hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
          if (cancelled) return;
          setLevels(data.levels.map((l, i) => l.height ? `${l.height}p` : `L${i}`));
          if (startPercent && video!.duration) {
            video!.currentTime = (startPercent / 100) * video!.duration;
          }
        });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (!cancelled && data.fatal) setError(t("playerError"));
        });
      } else {
        video!.src = source!.url;
      }
    }
    void load();
    return () => {
      cancelled = true;
      hlsRef.current?.destroy();
      hlsRef.current = null;
    };
    // startPercent hanya untuk muatan awal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source?.url]);

  function saveProgress(percent: number, status?: string) {
    const form = new FormData();
    form.set("type", track.type);
    form.set("provider", track.provider);
    form.set("providerId", track.providerId);
    form.set("title", track.title);
    if (track.image) form.set("image", track.image);
    if (track.unit != null) form.set("unit", String(track.unit));
    form.set("percent", String(Math.round(percent * 10) / 10));
    if (status) form.set("status", status);
    void trackMediaAction(form);
  }

  if (sources.length === 0) {
    return <p className="muted player-empty">{t("noSources")}</p>;
  }

  return (
    <div className="video-player">
      <video
        ref={videoRef}
        controls
        playsInline
        className="video-el"
        onTimeUpdate={(e) => {
          const now = Date.now();
          if (now - lastSaveRef.current < 20_000) return;
          lastSaveRef.current = now;
          const v = e.currentTarget;
          if (v.duration > 0) saveProgress((v.currentTime / v.duration) * 100);
        }}
        onEnded={() => saveProgress(100, "completed")}
        aria-label={track.title}
      >
        {subtitles.map((sub, i) => (
          <track key={`${sub.lang}-${i}`} kind="subtitles" src={sub.url} srcLang={sub.lang} label={sub.label} default={i === 0} />
        ))}
      </video>
      {error ? <p className="player-error" role="alert">{error}</p> : null}
      <div className="player-controls">
        <label className="player-field">
          <span>{t("quality")}</span>
          <select
            className="field player-select"
            value={sourceIdx}
            onChange={(e) => setSourceIdx(Number(e.target.value))}
            aria-label={t("quality")}
          >
            {sources.map((s, i) => (
              <option key={`${s.quality}-${i}`} value={i}>{s.quality}</option>
            ))}
          </select>
        </label>
        {levels.length > 0 ? (
          <label className="player-field">
            <span>HLS</span>
            <select
              className="field player-select"
              value={levelIdx}
              onChange={(e) => {
                const idx = Number(e.target.value);
                setLevelIdx(idx);
                const hls = hlsRef.current as unknown as { currentLevel?: number } | null;
                if (hls) hls.currentLevel = idx;
              }}
              aria-label="HLS level"
            >
              <option value={-1}>auto</option>
              {levels.map((label, i) => (
                <option key={label} value={i}>{label}</option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <style>{`
        .video-player { display: grid; gap: var(--space-3); }
        .video-el { width: 100%; border-radius: var(--radius-card); background: #000; aspect-ratio: 16 / 9; }
        .player-empty { font-size: var(--text-sm); }
        .player-error { font-size: var(--text-sm); color: var(--danger); }
        .player-controls { display: flex; flex-wrap: wrap; gap: var(--space-3); }
        .player-field { display: grid; gap: var(--space-1); font-size: var(--text-xs); color: var(--muted); }
        .player-select { min-height: 38px; min-width: 140px; }
      `}</style>
    </div>
  );
}
