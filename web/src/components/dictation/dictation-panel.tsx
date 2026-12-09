"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ClipboardCopy } from "lucide-react";
import { DictationButton } from "@/components/notes/dictation-button";

declare global {
  interface Window {
    altairDesktop?: {
      isDesktop?: boolean;
      sendDictationResult?: (text: string) => void;
    };
  }
}

export function DictationPanel() {
  const t = useTranslations("notes");
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);

  async function copyResult() {
    const finalText = text.trim();
    if (!finalText) return;
    try {
      await navigator.clipboard.writeText(finalText);
    } catch {
      // Jembatan desktop menulis clipboard dari main process.
    }
    window.altairDesktop?.sendDictationResult?.(finalText);
    setCopied(true);
  }

  return (
    <div className="dictation-panel">
      <DictationButton onText={(spoken) => setText((prev) => (prev ? `${prev} ${spoken}` : spoken))} />
      <textarea
        className="field dictation-text"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setCopied(false);
        }}
        rows={6}
        placeholder={t("quickCapturePlaceholder")}
        aria-label={t("quickCapturePlaceholder")}
        autoFocus
      />
      <button type="button" className="btn btn-primary dictation-copy" onClick={() => void copyResult()} disabled={!text.trim()}>
        <ClipboardCopy size={15} aria-hidden="true" /> {copied ? t("copied") : t("copyToClipboard")}
      </button>
      <style>{`
        .dictation-panel { display: grid; gap: var(--space-3); max-width: 560px; }
        .dictation-text { padding: var(--space-3); resize: vertical; min-height: 130px; }
        .dictation-copy { justify-self: start; }
      `}</style>
    </div>
  );
}
