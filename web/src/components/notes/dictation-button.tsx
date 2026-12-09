"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Mic, MicOff } from "lucide-react";

const INTL_LOCALE: Record<string, string> = { id: "id-ID", en: "en-US", ja: "ja-JP", ru: "ru-RU" };

type RecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function DictationButton({ onText }: { onText: (text: string) => void }) {
  const t = useTranslations("notes");
  const locale = useLocale();
  const [active, setActive] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const recognitionRef = useRef<RecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const sliceTimerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  async function sendChunk(blob: Blob) {
    const form = new FormData();
    form.set("audio", blob, "audio.webm");
    try {
      const response = await fetch("/api/ai/transcribe", { method: "POST", body: form });
      const data = (await response.json().catch(() => null)) as { text?: string; error?: string } | null;
      if (response.ok && data?.text) onText(data.text);
      else if (!response.ok && data?.error) setNotice(data.error);
    } catch {
      setNotice(t("dictateError"));
    }
  }

  function stopRecorder() {
    if (sliceTimerRef.current) window.clearInterval(sliceTimerRef.current);
    sliceTimerRef.current = null;
    recorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
  }

  async function startRecorderFallback() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        chunksRef.current = [];
        if (blob.size > 0) void sendChunk(blob);
      };
      recorder.start(1000);
      // Chunk ±60 detik seperti rencana fase.
      sliceTimerRef.current = window.setInterval(() => {
        if (recorder.state === "recording") {
          recorder.stop();
          recorder.start(1000);
        }
      }, 60_000);
      setActive(true);
    } catch {
      setNotice(t("dictateError"));
    }
  }

  function toggle() {
    if (active) {
      recognitionRef.current?.stop();
      stopRecorder();
      setActive(false);
      return;
    }
    setNotice(null);
    const Cls = (window as unknown as { SpeechRecognition?: new () => RecognitionLike; webkitSpeechRecognition?: new () => RecognitionLike }).SpeechRecognition
      ?? (window as unknown as { webkitSpeechRecognition?: new () => RecognitionLike }).webkitSpeechRecognition;
    if (Cls) {
      const recognition = new Cls();
      recognition.lang = INTL_LOCALE[locale] ?? "id-ID";
      recognition.interimResults = false;
      recognition.continuous = true;
      recognition.onresult = (event) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          if (result?.[0]) parts.push(result[0].transcript);
        }
        const text = parts.join(" ").trim();
        if (text) onText(text);
      };
      recognition.onerror = () => {
        setActive(false);
        setNotice(t("dictateError"));
      };
      recognition.onend = () => setActive(false);
      recognitionRef.current = recognition;
      recognition.start();
      setActive(true);
    } else {
      void startRecorderFallback();
    }
  }

  return (
    <span className="dictation-wrap">
      <button
        type="button"
        className={`btn btn-ghost dictate-btn${active ? " dictate-active" : ""}`}
        onClick={toggle}
        aria-pressed={active}
        aria-label={active ? t("dictateStop") : t("dictateStart")}
        title={active ? t("dictateStop") : t("dictateStart")}
      >
        {active ? <MicOff size={15} aria-hidden="true" /> : <Mic size={15} aria-hidden="true" />}
        <span>{active ? t("dictateStop") : t("dictateStart")}</span>
      </button>
      {notice ? <span className="dictate-notice" role="status">{notice}</span> : null}
      <style>{`
        .dictation-wrap { display: inline-flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
        .dictate-btn { min-height: 38px; font-size: var(--text-xs); }
        .dictate-active { color: var(--danger); border-color: color-mix(in srgb, var(--danger) 55%, var(--border)); }
        .dictate-notice { font-size: var(--text-xs); color: var(--muted); max-width: 42ch; }
      `}</style>
    </span>
  );
}
