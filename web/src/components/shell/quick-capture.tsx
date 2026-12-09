"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { quickCaptureAction } from "@/lib/notes-actions";
import { DictationButton } from "@/components/notes/dictation-button";

export function QuickCapture({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("notes");
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => window.clearTimeout(timer);
  }, [open]);

  function close() {
    setText("");
    setError(null);
    onClose();
  }

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim()) return;
    startTransition(async () => {
      const result = await quickCaptureAction(text);
      if (result.status === "error") {
        setError(result.code === "db" ? t("dbErrorMsg") : t("invalidMsg"));
        return;
      }
      close();
      router.push("/notes?capture=1");
      router.refresh();
    });
  }

  return (
    <div
      className="capture-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <form className="capture-card" onSubmit={submit} aria-label={t("quickCapture")}>
        <div className="capture-head">
          <h2 className="capture-title">{t("quickCapture")}</h2>
          <button type="button" className="capture-close" onClick={close} aria-label="Close">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <textarea
          ref={inputRef}
          className="field capture-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder={t("quickCapturePlaceholder")}
          aria-label={t("quickCapturePlaceholder")}
        />
        <div className="capture-actions">
          <DictationButton onText={(spoken) => setText((prev) => (prev ? `${prev} ${spoken}` : spoken))} />
          <button type="submit" className="btn btn-primary capture-submit" disabled={pending || !text.trim()}>
            {pending ? "..." : t("toInbox")}
          </button>
        </div>
        {error ? <p className="capture-error" role="alert">{error}</p> : null}
      </form>

      <style>{`
        .capture-overlay {
          position: fixed; inset: 0; z-index: 70;
          display: grid; place-items: start center;
          padding: 14vh var(--space-4) var(--space-4);
          background: rgb(0 0 0 / 0.45); backdrop-filter: blur(6px);
        }
        .capture-card {
          width: min(560px, 100%); display: grid; gap: var(--space-3);
          padding: var(--space-5, 20px);
          background: var(--surface); border: 1px solid var(--border);
          border-radius: var(--radius-card); box-shadow: 0 28px 80px rgb(0 0 0 / 0.45);
        }
        .capture-head { display: flex; align-items: center; justify-content: space-between; }
        .capture-title { font-size: 1.125rem; }
        .capture-close {
          display: grid; place-items: center; width: 36px; height: 36px;
          border-radius: 10px; border: 1px solid transparent;
          background: transparent; color: var(--muted); cursor: pointer;
        }
        .capture-close:hover { background: var(--surface-2); color: var(--fg); }
        .capture-input { min-height: 110px; padding: var(--space-3); resize: vertical; }
        .capture-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3); }
        .capture-submit { min-height: 40px; }
        .capture-error { font-size: var(--text-sm); color: var(--danger); }
      `}</style>
    </div>
  );
}
