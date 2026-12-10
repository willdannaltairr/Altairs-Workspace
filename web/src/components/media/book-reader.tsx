"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { trackMediaAction } from "@/lib/media-actions";

export type TrackInfo = {
  type: string;
  provider: string;
  providerId: string;
  title: string;
  image: string | null;
  unit: number | null;
};

export function savePercent(track: TrackInfo, percent: number) {
  const form = new FormData();
  form.set("type", track.type);
  form.set("provider", track.provider);
  form.set("providerId", track.providerId);
  form.set("title", track.title);
  if (track.image) form.set("image", track.image);
  form.set("percent", String(Math.round(percent * 10) / 10));
  void trackMediaAction(form);
}

export function BookReader({ url, ext, track }: { url: string; ext: "epub" | "pdf"; track: TrackInfo }) {
  const t = useTranslations("media");
  const epubRef = useRef<HTMLDivElement>(null);
  const saveTimer = useRef<number | null>(null);
  const [pdfReady, setPdfReady] = useState(false);
  const [numPages, setNumPages] = useState(0);
  const [pageNum, setPageNum] = useState(1);

  useEffect(() => {
    if (ext !== "epub" || !epubRef.current) return;
    let rendition: { destroy?: () => void } | null = null;
    let cancelled = false;
    (async () => {
      const mod = await import("epub.js/build/epub.js");
      if (cancelled || !epubRef.current) return;
      const ePubFn = (mod as unknown as { default?: (u: string) => never }).default ?? (mod as unknown as (u: string) => never);
      const book = (ePubFn as (u: string) => { renderTo: (el: HTMLElement, opts: Record<string, unknown>) => { display: () => Promise<void>; on: (name: string, cb: (loc: unknown) => void) => void; destroy?: () => void } })(url);
      rendition = book.renderTo(epubRef.current, { width: "100%", height: 560, flow: "scrolled-doc" }) as never;
      await (rendition as unknown as { display: () => Promise<void> }).display();
      (rendition as unknown as { on: (name: string, cb: (loc: { start?: { percentage?: number } }) => void) => void }).on(
        "relocated",
        (loc) => {
          const pct = loc?.start?.percentage;
          if (typeof pct !== "number") return;
          if (saveTimer.current) window.clearTimeout(saveTimer.current);
          saveTimer.current = window.setTimeout(() => savePercent(track, pct * 100), 1500);
        },
      );
    })().catch(() => undefined);
    return () => {
      cancelled = true;
      rendition?.destroy?.();
    };
    // track sengaja hanya dari props awal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ext, url]);

  if (ext === "epub") {
    return (
      <div className="book-reader">
        <div ref={epubRef} className="epub-view" aria-label={track.title} />
        <style>{`
          .epub-view { width: 100%; min-height: 560px; border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); overflow: hidden; }
        `}</style>
      </div>
    );
  }

  return (
    <PdfReader url={url} track={track} numPages={numPages} setNumPages={setNumPages} pageNum={pageNum} setPageNum={setPageNum} ready={pdfReady} setReady={setPdfReady} t={t} />
  );
}

function PdfReader({
  url,
  track,
  numPages,
  setNumPages,
  pageNum,
  setPageNum,
  ready,
  setReady,
  t,
}: {
  url: string;
  track: TrackInfo;
  numPages: number;
  setNumPages: (n: number) => void;
  pageNum: number;
  setPageNum: (n: number) => void;
  ready: boolean;
  setReady: (v: boolean) => void;
  t: (key: string) => string;
}) {
  const [Doc, setDoc] = useState<React.ComponentType<{ file: string; onLoadSuccess: (pdf: { numPages: number }) => void; onLoadError: () => void; children: React.ReactNode }> | null>(null);
  const [Page, setPageComp] = useState<React.ComponentType<{ pageNumber: number; width?: number; renderTextLayer: boolean; renderAnnotationLayer: boolean }> | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const mod = await import("react-pdf");
      const { pdfjs } = mod;
      pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
      if (cancelled) return;
      setDoc(() => mod.Document as never);
      setPageComp(() => mod.Page as never);
      setReady(true);
    })().catch(() => setFailed(true));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (numPages > 0) savePercent(track, (pageNum / numPages) * 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageNum, numPages]);

  if (failed) return <p className="muted reader-empty">{t("playerError")}</p>;
  if (!ready || !Doc || !Page) return <p className="muted reader-empty">{t("loadingBook")}</p>;

  return (
    <div className="pdf-reader">
      <div className="pdf-toolbar">
        <button type="button" className="btn btn-ghost pdf-btn" disabled={pageNum <= 1} onClick={() => setPageNum(Math.max(1, pageNum - 1))}>←</button>
        <span className="muted pdf-page-label">{pageNum} / {numPages || "—"}</span>
        <button type="button" className="btn btn-ghost pdf-btn" disabled={numPages > 0 && pageNum >= numPages} onClick={() => setPageNum(Math.min(numPages || pageNum + 1, pageNum + 1))}>→</button>
      </div>
      <div className="pdf-view">
        <Doc
          file={url}
          onLoadSuccess={(pdf) => setNumPages(pdf.numPages)}
          onLoadError={() => setFailed(true)}
        >
          <Page pageNumber={pageNum} width={760} renderTextLayer renderAnnotationLayer={false} />
        </Doc>
      </div>
      <style>{`
        .reader-empty { font-size: var(--text-sm); }
        .pdf-reader { display: grid; gap: var(--space-3); justify-items: center; }
        .pdf-toolbar { display: flex; align-items: center; gap: var(--space-2); }
        .pdf-btn { min-height: 38px; min-width: 44px; }
        .pdf-page-label { font-size: var(--text-sm); font-variant-numeric: tabular-nums; }
        .pdf-view { width: 100%; display: grid; justify-items: center; border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); padding: var(--space-3); overflow-x: auto; }
      `}</style>
    </div>
  );
}
