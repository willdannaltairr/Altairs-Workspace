"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { MusicTrack } from "@/lib/music";
import { trackMediaAction } from "@/lib/media-actions";

function clock(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return "0:00";
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function compactPlays(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}jt`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}rb`;
  return String(Math.round(n));
}

function saveMusicProgress(track: MusicTrack, audio: HTMLAudioElement | null, completed: boolean) {
  if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
  const percent = Math.min(100, Math.max(0, (audio.currentTime / audio.duration) * 100));
  if (!completed && percent < 2) return;
  const form = new FormData();
  form.set("type", "music");
  form.set("provider", "ytmusic");
  form.set("providerId", track.id);
  form.set("title", track.title);
  if (track.image) form.set("image", track.image);
  form.set("status", completed ? "completed" : "in_progress");
  form.set("percent", String(Math.round(percent * 10) / 10));
  void trackMediaAction(form).catch(() => {
    // Progres gagal disimpan tidak boleh mengganggu pemutaran.
  });
}

export function MusicPlayer({ tracks }: { tracks: MusicTrack[] }) {
  const t = useTranslations("media");
  const tNotch = useTranslations("notch");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentRef = useRef<MusicTrack | null>(null);
  const resolvedRef = useRef(new Map<string, string>());
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const current = tracks.find((tr) => tr.id === currentId) ?? null;

  function saveProgress(track: MusicTrack, completed: boolean) {
    saveMusicProgress(track, audioRef.current, completed);
  }

  function playTrack(track: MusicTrack) {
    const audio = audioRef.current;
    if (!audio) return;
    setError(null);
    if (currentRef.current?.id === track.id) {
      if (audio.paused) {
        void audio.play().catch(() => setError(t("musicPlayError")));
      } else {
        audio.pause();
        saveProgress(track, false);
      }
      return;
    }
    currentRef.current = track;
    setCurrentId(track.id);
    setProgress(0);
    setDuration(track.duration);
    void (async () => {
      try {
        let url = track.streamUrl || resolvedRef.current.get(track.id) || "";
        if (!url) {
          const res = await fetch(`/api/music/stream?id=${encodeURIComponent(track.id)}`);
          const data = (await res.json().catch(() => null)) as { url?: unknown } | null;
          url = typeof data?.url === "string" ? data.url : "";
          if (!res.ok || !url) throw new Error("stream tidak tersedia");
          resolvedRef.current.set(track.id, url);
        }
        if (currentRef.current?.id !== track.id) return;
        audio.src = url;
        audio.load();
        await audio.play();
      } catch {
        if (currentRef.current?.id === track.id) setError(t("musicPlayError"));
      }
    })();
  }

  // Simpan progres berkala selama lagu diputar.
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const track = currentRef.current;
      if (track) saveMusicProgress(track, audioRef.current, false);
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [playing]);

  function closePlayer() {
    const audio = audioRef.current;
    if (audio && currentRef.current) saveProgress(currentRef.current, false);
    audio?.pause();
    if (audio) audio.removeAttribute("src");
    currentRef.current = null;
    setCurrentId(null);
    setPlaying(false);
    setProgress(0);
  }

  const pct = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0;

  return (
    <div className="music-player">
      <ul className="music-rows">
        {tracks.map((track) => {
          const isCurrent = track.id === currentId;
          const isPlayingThis = isCurrent && playing;
          return (
            <li key={track.id} className={`music-row${isCurrent ? " music-row-current" : ""}`}>
              <button
                type="button"
                className="music-play-btn"
                onClick={() => playTrack(track)}
                aria-label={`${isPlayingThis ? tNotch("pause") : tNotch("play")} · ${track.title}`}
                title={`${isPlayingThis ? tNotch("pause") : tNotch("play")} · ${track.title}`}
              >
                {isPlayingThis ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
              </button>
              {track.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={track.image} alt="" className="music-cover" loading="lazy" />
              ) : (
                <span className="music-cover music-cover-empty" aria-hidden="true" />
              )}
              <span className="music-meta">
                <span className="music-title">{track.title}</span>
                <span className="muted music-artist">{track.artist}</span>
              </span>
              {track.genre ? <span className="music-genre">{track.genre}</span> : null}
              <span className="muted music-plays">{compactPlays(track.plays)}</span>
              <span className="music-dur">{clock(track.duration)}</span>
            </li>
          );
        })}
      </ul>

      {error ? (
        <p className="music-error" role="alert">{error}</p>
      ) : null}

      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || current?.duration || 0)}
        onEnded={() => {
          const track = currentRef.current;
          if (track) saveProgress(track, true);
          const idx = track ? tracks.findIndex((tr) => tr.id === track.id) : -1;
          const next = idx >= 0 ? tracks[idx + 1] : undefined;
          if (next) playTrack(next);
          else setPlaying(false);
        }}
        onError={() => {
          if (currentRef.current) setError(t("musicPlayError"));
        }}
      />

      {current ? (
        <div className="music-transport" role="region" aria-label={t("music")}>
          <button
            type="button"
            className="music-transport-btn"
            onClick={() => playTrack(current)}
            aria-label={playing ? tNotch("pause") : tNotch("play")}
            title={playing ? tNotch("pause") : tNotch("play")}
          >
            {playing ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
          </button>
          {current.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={current.image} alt="" className="music-transport-cover" />
          ) : null}
          <span className="music-transport-meta">
            <span className="music-transport-title">{current.title}</span>
            <span className="muted music-transport-artist">{current.artist}</span>
          </span>
          <span className="music-time">{clock(progress)}</span>
          <input
            type="range"
            className="music-seek"
            min={0}
            max={1000}
            value={Math.round(pct * 10)}
            aria-label={current.title}
            onChange={(e) => {
              const audio = audioRef.current;
              const target = (Number(e.currentTarget.value) / 1000) * duration;
              if (audio && Number.isFinite(target)) {
                audio.currentTime = target;
                setProgress(target);
              }
            }}
          />
          <span className="music-time">{clock(duration)}</span>
          <button type="button" className="music-transport-close" onClick={closePlayer} aria-label={tNotch("dismiss")} title={tNotch("dismiss")}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <style>{`
        .music-rows { list-style: none; margin: 0; padding: 0; display: grid; }
        .music-row {
          display: flex; align-items: center; gap: var(--space-3);
          padding: var(--space-2) var(--space-1);
          border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
        }
        .music-row-current { background: color-mix(in srgb, var(--accent) 8%, transparent); }
        .music-play-btn {
          display: grid; place-items: center; width: 36px; height: 36px; flex: 0 0 36px;
          border-radius: 999px; border: 1px solid var(--border); background: var(--surface-2);
          color: var(--fg); cursor: pointer;
          transition: background-color var(--duration-control) var(--ease-out), color var(--duration-control) var(--ease-out);
        }
        .music-play-btn:hover { background: var(--accent); color: var(--on-accent); }
        .music-cover { width: 40px; height: 40px; flex: 0 0 40px; border-radius: 6px; object-fit: cover; border: 1px solid var(--border); background: var(--surface-2); }
        .music-meta { display: grid; flex: 1; min-width: 0; }
        .music-title { font-size: var(--text-sm); font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .music-artist { font-size: var(--text-xs); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .music-genre {
          font-size: var(--text-xs); padding: 2px var(--space-2); border-radius: 999px; flex: 0 0 auto;
          border: 1px solid color-mix(in srgb, var(--accent) 40%, var(--border));
          color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, transparent);
        }
        .music-plays { font-size: var(--text-xs); font-variant-numeric: tabular-nums; flex: 0 0 auto; }
        .music-dur { font-size: var(--text-xs); font-variant-numeric: tabular-nums; color: var(--muted); flex: 0 0 auto; min-width: 36px; text-align: right; }
        .music-error { color: var(--danger); font-size: var(--text-sm); margin-top: var(--space-2); }
        .music-transport {
          position: fixed; left: 50%; transform: translateX(-50%);
          bottom: calc(150px + env(safe-area-inset-bottom));
          z-index: 42; display: flex; align-items: center; gap: var(--space-3);
          width: min(94vw, 760px); padding: var(--space-2) var(--space-3);
          border: 1px solid var(--border); border-radius: 999px;
          background: color-mix(in srgb, var(--surface) 94%, transparent);
          backdrop-filter: blur(16px); box-shadow: 0 14px 36px rgb(0 0 0 / 0.28);
        }
        .music-transport-btn {
          display: grid; place-items: center; width: 40px; height: 40px; flex: 0 0 40px;
          border-radius: 999px; border: none; background: var(--accent); color: var(--on-accent); cursor: pointer;
        }
        .music-transport-cover { width: 36px; height: 36px; flex: 0 0 36px; border-radius: 6px; object-fit: cover; }
        .music-transport-meta { display: grid; min-width: 0; max-width: 200px; }
        .music-transport-title { font-size: var(--text-sm); font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .music-transport-artist { font-size: var(--text-xs); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .music-time { font-size: var(--text-xs); font-variant-numeric: tabular-nums; color: var(--muted); flex: 0 0 auto; }
        .music-seek { flex: 1; min-width: 60px; accent-color: var(--accent); cursor: pointer; }
        .music-transport-close {
          display: grid; place-items: center; width: 32px; height: 32px; flex: 0 0 32px;
          border-radius: 999px; border: none; background: transparent; color: var(--muted); cursor: pointer;
        }
        .music-transport-close:hover { color: var(--fg); background: var(--surface-2); }
        @media (min-width: 1024px) {
          .music-transport { bottom: 96px; }
        }
        @media (max-width: 640px) {
          .music-genre, .music-plays { display: none; }
          .music-transport-meta { max-width: 110px; }
        }
      `}</style>
    </div>
  );
}
