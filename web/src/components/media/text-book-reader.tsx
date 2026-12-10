"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { savePercent, type TrackInfo } from "@/components/media/book-reader";

/**
 * Reader teks untuk buku eksternal (Gutenberg/IA). Teks penuh diambil dari
 * route server /api/books/text lalu dirender sebagai paragraf yang bisa
 * di-scroll — tidak bergantung pada rendering EPUB epub.js di klien, yang
 * gagal diam-diam (layar kosong) pada sebagian EPUB.
 */
export function TextBookReader({
  provider,
  providerId,
  track,
}: {
  provider: string;
  providerId: string;
  track: TrackInfo;
}) {
  const t = useTranslations("media");
  const scrollRef = useRef<HTMLDivElement>(null);
  const saveTimer = useRef<number | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/books/text?provider=${encodeURIComponent(provider)}&id=${encodeURIComponent(providerId)}`,
          { cache: "no-store" },
        );
        if (!res.ok) throw new Error("text");
        const data = (await res.json().catch(() => null)) as { text?: unknown } | null;
        if (typeof data?.text !== "string" || !data.text) throw new Error("text");
        if (!cancelled) setText(data.text);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [provider, providerId]);

  const paragraphs = useMemo(
    () =>
      (text ?? "")
        .split(/\r?\n{2,}/)
        .map((p) => p.replace(/\r?\n/g, " ").trim())
        .filter(Boolean),
    [text],
  );

  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    const percent = max > 0 ? (el.scrollTop / max) * 100 : 0;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => savePercent(track, percent), 1500);
  }

  if (failed) return <p className="muted reader-empty" role="status">{t("playerError")}</p>;
  if (!text) return <p className="muted reader-empty" role="status">{t("loadingBook")}</p>;

  return (
    <div className="book-reader">
      <div ref={scrollRef} className="text-reader" aria-label={track.title} onScroll={onScroll}>
        {paragraphs.map((p, i) => (
          <p key={i} className="text-para">{p}</p>
        ))}
      </div>
      <style>{`
        .text-reader { height: 560px; overflow-y: auto; border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); padding: var(--space-5, 20px); }
        .text-para { font-size: var(--text-base); line-height: 1.75; margin: 0 0 var(--space-4); text-align: justify; overflow-wrap: break-word; }
        .text-para:last-child { margin-bottom: 0; }
      `}</style>
    </div>
  );
}
