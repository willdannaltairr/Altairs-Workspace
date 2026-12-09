"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { BookUp } from "lucide-react";
import { trackMediaAction } from "@/lib/media-actions";

export function BookUpload() {
  const t = useTranslations("media");
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onFile(file: File) {
    setError(null);
    startTransition(async () => {
      const form = new FormData();
      form.set("file", file);
      try {
        const response = await fetch("/api/storage/upload-book", { method: "POST", body: form });
        const data = (await response.json().catch(() => null)) as { key?: string; ext?: string; error?: string } | null;
        if (!response.ok || !data?.key || !data.ext) {
          setError(data?.error ?? t("uploadError"));
          return;
        }
        const track = new FormData();
        track.set("type", "book");
        track.set("provider", "local");
        track.set("providerId", data.key);
        track.set("title", file.name.replace(/\.(epub|pdf)$/i, "").slice(0, 300));
        track.set("status", "in_progress");
        const tracked = await trackMediaAction(track);
        if (tracked.status === "error") {
          setError(t("uploadError"));
          return;
        }
        router.push(`/library/book?key=${encodeURIComponent(data.key)}&title=${encodeURIComponent(file.name.replace(/\.(epub|pdf)$/i, ""))}&ext=${data.ext}`);
        router.refresh();
      } catch {
        setError(t("uploadError"));
      }
    });
  }

  return (
    <div className="book-upload">
      <input
        ref={fileRef}
        type="file"
        accept=".epub,.pdf"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
      <button type="button" className="btn btn-ghost book-upload-btn" disabled={pending} onClick={() => fileRef.current?.click()}>
        <BookUp size={15} aria-hidden="true" /> {pending ? "..." : t("uploadBook")}
      </button>
      <span className="muted book-upload-hint">{t("uploadBookHint")}</span>
      {error ? <span className="book-upload-error" role="alert">{error}</span> : null}
      <style>{`
        .book-upload { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
        .book-upload-btn { min-height: 40px; font-size: var(--text-xs); }
        .book-upload-hint { font-size: var(--text-xs); }
        .book-upload-error { font-size: var(--text-xs); color: var(--danger); }
      `}</style>
    </div>
  );
}
