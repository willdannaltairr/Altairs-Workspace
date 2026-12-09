"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { trackMediaAction } from "@/lib/media-actions";

type TrackInfo = {
  type: string;
  provider: string;
  providerId: string;
  title: string;
  image: string | null;
  unit: number | null;
};

export function MangaReader({ pages, track }: { pages: string[]; track: TrackInfo }) {
  const t = useTranslations("media");
  const [mode, setMode] = useState<"page" | "webtoon">("page");
  const [page, setPage] = useState(0);
  const [zoom, setZoom] = useState(100);
  const saveTimer = useRef<number | null>(null);

  useEffect(() => {
    if (pages.length === 0) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      const form = new FormData();
      form.set("type", track.type);
      form.set("provider", track.provider);
      form.set("providerId", track.providerId);
      form.set("title", track.title);
      if (track.image) form.set("image", track.image);
      if (track.unit != null) form.set("unit", String(track.unit));
      form.set("percent", String(Math.round(((page + 1) / pages.length) * 1000) / 10));
      void trackMediaAction(form);
    }, 1200);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [page, pages.length, track]);

  if (pages.length === 0) return <p className="muted reader-empty">{t("noPages")}</p>;

  return (
    <div className="manga-reader">
      <div className="reader-toolbar">
        <div className="mode-switch" role="group" aria-label={t("readerMode")}>
          <button type="button" className={`mode-btn${mode === "page" ? " mode-btn-active" : ""}`} onClick={() => setMode("page")} aria-pressed={mode === "page"}>
            {t("modePage")}
          </button>
          <button type="button" className={`mode-btn${mode === "webtoon" ? " mode-btn-active" : ""}`} onClick={() => setMode("webtoon")} aria-pressed={mode === "webtoon"}>
            {t("modeWebtoon")}
          </button>
        </div>
        <label className="zoom-label">
          <span>{t("zoom")}</span>
          <input type="range" min={50} max={200} step={10} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label={t("zoom")} />
          <span className="muted">{zoom}%</span>
        </label>
        {mode === "page" ? (
          <span className="page-indicator muted">{page + 1} / {pages.length}</span>
        ) : null}
      </div>

      {mode === "page" ? (
        <div className="reader-page-mode">
          <button type="button" className="reader-nav" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))} aria-label={t("prevPage")}>
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pages[page]} alt={`${track.title} ${page + 1}`} className="reader-img" style={{ width: `${zoom}%` }} />
          <button type="button" className="reader-nav" disabled={page >= pages.length - 1} onClick={() => setPage((p) => Math.min(pages.length - 1, p + 1))} aria-label={t("nextPage")}>
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="reader-webtoon">
          {pages.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={src} alt={`${track.title} ${i + 1}`} className="reader-img reader-webtoon-img" style={{ width: `${zoom}%` }} loading="lazy" />
          ))}
        </div>
      )}

      <style>{`
        .manga-reader { display: grid; gap: var(--space-3); }
        .reader-empty { font-size: var(--text-sm); }
        .reader-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); }
        .mode-switch { display: flex; gap: 2px; padding: 3px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface); }
        .mode-btn { min-height: 34px; padding: 0 var(--space-3); border: none; border-radius: 999px; background: transparent; color: var(--muted); font-size: var(--text-xs); cursor: pointer; }
        .mode-btn-active { background: var(--surface-2); color: var(--fg); }
        .zoom-label { display: inline-flex; align-items: center; gap: var(--space-2); font-size: var(--text-xs); color: var(--muted); }
        .page-indicator { font-size: var(--text-xs); font-variant-numeric: tabular-nums; }
        .reader-page-mode { display: grid; grid-template-columns: 44px 1fr 44px; align-items: center; gap: var(--space-2); }
        .reader-img { max-width: 100%; margin: 0 auto; border-radius: var(--radius-control); display: block; }
        .reader-nav {
          display: grid; place-items: center; width: 44px; height: 44px;
          border-radius: 999px; border: 1px solid var(--border); background: var(--surface);
          color: var(--fg); cursor: pointer;
        }
        .reader-nav:disabled { opacity: 0.35; cursor: default; }
        .reader-webtoon { display: grid; gap: 0; justify-items: center; }
        .reader-webtoon-img { border-radius: 0; }
      `}</style>
    </div>
  );
}
