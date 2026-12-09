"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Bot, Plus, Trash2, Volume2, Wrench } from "lucide-react";
import { addMemoryAction, deleteMemoryAction } from "@/lib/jarvis-actions";
import { DictationButton } from "@/components/notes/dictation-button";
import type { MemoryRow, MessageRow } from "@/lib/jarvis";

type UiMessage = { role: "user" | "assistant" | "tool"; content: string };

const INTL_LOCALE: Record<string, string> = { id: "id-ID", en: "en-US", ja: "ja-JP", ru: "ru-RU" };

export function ChatPanel({
  conversationId: initialConversationId,
  initialMessages,
  aiConfigured,
}: {
  conversationId: string | null;
  initialMessages: MessageRow[];
  aiConfigured: boolean;
}) {
  const t = useTranslations("jarvis");
  const locale = useLocale();
  const router = useRouter();
  const [messages, setMessages] = useState<UiMessage[]>(
    initialMessages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
  );
  const [conversationId, setConversationId] = useState<string | null>(initialConversationId);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setError(null);
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: text }, { role: "assistant", content: "" }]);
    setBusy(true);
    try {
      const response = await fetch("/api/jarvis/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, message: text }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? t("sendFailed"));
      }
      if (!response.body) throw new Error(t("sendFailed"));
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let doneId: string | null = null;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          try {
            const eventData = JSON.parse(line.slice(5).trim()) as { type?: string; text?: string; name?: string; ok?: boolean; conversationId?: string; message?: string };
            if (eventData.type === "token" && eventData.text) {
              const chunk = eventData.text;
              setMessages((prev) => {
                const next = [...prev];
                const last = next[next.length - 1];
                if (last?.role === "assistant") last.content += chunk;
                return next;
              });
            } else if (eventData.type === "tool" && eventData.name) {
              setMessages((prev) => [...prev.slice(0, -1), { role: "tool", content: `${eventData.name} ${eventData.ok ? "✓" : "✗"}` }, { role: "assistant", content: "" }]);
            } else if (eventData.type === "done" && eventData.conversationId) {
              doneId = eventData.conversationId;
            } else if (eventData.type === "error") {
              throw new Error(eventData.message ?? t("sendFailed"));
            }
          } catch (parseError) {
            if (parseError instanceof Error && parseError.message !== t("sendFailed") && !line.includes('"token"')) {
              // Abaikan baris parsial; error event dilempar di bawah.
            }
            if (line.includes('"type":"error"') || line.includes('"type": "error"')) throw parseError;
          }
        }
      }
      if (doneId) {
        setConversationId(doneId);
        router.replace(`/jarvis?c=${doneId}`, { scroll: false });
        router.refresh();
      }
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : t("sendFailed"));
      setMessages((prev) => prev.filter((m, i) => !(i === prev.length - 1 && m.role === "assistant" && m.content === "")));
    } finally {
      setBusy(false);
    }
  }

  function speak(text: string) {
    if (!("speechSynthesis" in window) || !text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = INTL_LOCALE[locale] ?? "id-ID";
    window.speechSynthesis.speak(utterance);
  }

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant" && m.content)?.content ?? "";

  return (
    <div className="chat-panel">
      {!aiConfigured ? (
        <p className="chat-notice" role="status">
          {t("notConfigured")}{" "}
          <a href="/settings">{t("openSettings")}</a>
        </p>
      ) : null}

      <div className="chat-messages" ref={scrollRef} aria-live="polite">
        {messages.length === 0 ? (
          <p className="muted chat-empty">{t("emptyHint")}</p>
        ) : (
          messages.map((message, i) =>
            message.role === "tool" ? (
              <p key={i} className="chat-tool">
                <Wrench size={12} aria-hidden="true" /> {message.content}
              </p>
            ) : (
              <div key={i} className={`chat-bubble chat-${message.role}`}>
                <p className="chat-role">{message.role === "user" ? t("youLabel") : t("jarvisLabel")}</p>
                <p className="chat-content">{message.content || (busy ? "…" : "")}</p>
              </div>
            ),
          )
        )}
      </div>

      <form className="chat-form" onSubmit={send}>
        <DictationButton onText={(spoken) => setInput((prev) => (prev ? `${prev} ${spoken}` : spoken))} />
        <textarea
          className="field chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={2}
          placeholder={t("inputPlaceholder")}
          aria-label={t("inputPlaceholder")}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <div className="chat-actions">
          {lastAssistant ? (
            <button type="button" className="btn btn-ghost chat-btn" onClick={() => speak(lastAssistant)} aria-label={t("speak")}>
              <Volume2 size={14} aria-hidden="true" /> {t("speak")}
            </button>
          ) : null}
          <button type="submit" className="btn btn-primary chat-btn" disabled={busy || !input.trim()}>
            <Bot size={14} aria-hidden="true" /> {busy ? "..." : t("send")}
          </button>
        </div>
      </form>

      {error ? <p className="chat-error" role="alert">{error}</p> : null}

      <style>{`
        .chat-panel { display: grid; gap: var(--space-3); }
        .chat-notice { font-size: var(--text-sm); color: var(--warning); margin: 0; }
        .chat-notice a { color: var(--accent); }
        .chat-messages {
          display: grid; gap: var(--space-3);
          min-height: 260px; max-height: 52vh; overflow-y: auto;
          padding: var(--space-1);
        }
        .chat-empty { font-size: var(--text-sm); }
        .chat-bubble { display: grid; gap: 2px; max-width: 86%; padding: var(--space-3); border-radius: var(--radius-card); border: 1px solid var(--border); }
        .chat-user { justify-self: end; background: color-mix(in srgb, var(--accent) 16%, var(--surface)); }
        .chat-assistant { justify-self: start; background: var(--surface-2); }
        .chat-role { font-size: var(--text-xs); color: var(--muted); margin: 0; text-transform: uppercase; letter-spacing: 0.08em; }
        .chat-content { margin: 0; font-size: var(--text-sm); white-space: pre-wrap; overflow-wrap: anywhere; }
        .chat-tool { display: flex; align-items: center; gap: 6px; font-size: var(--text-xs); color: var(--muted); margin: 0; justify-self: center; }
        .chat-form { display: grid; gap: var(--space-2); border-top: 1px solid var(--border); padding-top: var(--space-3); }
        .chat-input { padding: var(--space-3); resize: vertical; min-height: 64px; }
        .chat-actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
        .chat-btn { min-height: 40px; font-size: var(--text-xs); }
        .chat-error { font-size: var(--text-sm); color: var(--danger); margin: 0; }
        .chat-hidden-label { display: none; }
      `}</style>
    </div>
  );
}

export function MemoriesPanel({ memories }: { memories: MemoryRow[] }) {
  const t = useTranslations("jarvis");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(promise: Promise<{ status: string; code?: string }>) {
    startTransition(async () => {
      const result = await promise;
      if (result.status === "error") {
        setError(t("memoryError"));
        return;
      }
      setError(null);
      router.refresh();
    });
  }

  return (
    <div className="memories-panel">
      {memories.length === 0 ? (
        <p className="muted memories-empty">{t("noMemories")}</p>
      ) : (
        <ul className="memory-list">
          {memories.map((m) => (
            <li key={m.id} className="memory-row">
              <span className="memory-main">
                <span>{m.content}</span>
                <span className="muted memory-sub">{m.kind} · ★{m.importance}</span>
              </span>
              <button
                type="button"
                className="memory-del"
                disabled={pending}
                onClick={() => run(deleteMemoryAction(m.id))}
                aria-label={`${t("forget")} ${m.content}`}
              >
                <Trash2 size={13} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="memory-form"
        onSubmit={(e) => {
          e.preventDefault();
          run(addMemoryAction(new FormData(e.currentTarget)));
          e.currentTarget.reset();
        }}
      >
        <input name="content" className="field memory-input" placeholder={t("memoryPlaceholder")} aria-label={t("memoryPlaceholder")} required maxLength={1000} />
        <button type="submit" className="btn btn-ghost inline-btn" disabled={pending}>
          <Plus size={13} aria-hidden="true" /> {t("rememberBtn")}
        </button>
      </form>
      {error ? <p className="chat-error" role="alert">{error}</p> : null}
      <style>{`
        .memories-panel { display: grid; gap: var(--space-3); }
        .memory-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .memory-row { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-2) 0; border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent); font-size: var(--text-sm); }
        .memory-row:last-child { border-bottom: none; }
        .memory-main { display: grid; flex: 1; min-width: 0; }
        .memory-sub { font-size: var(--text-xs); }
        .memory-del { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 9px; border: 1px solid var(--border); background: var(--surface); color: var(--muted); cursor: pointer; flex: 0 0 auto; }
        .memory-del:hover { color: var(--danger); }
        .memory-form { display: flex; gap: var(--space-2); flex-wrap: wrap; }
        .memory-input { flex: 1; min-width: 160px; min-height: 38px; }
        .inline-btn { min-height: 38px; font-size: var(--text-xs); }
        .memories-empty { font-size: var(--text-sm); }
        .chat-error { font-size: var(--text-sm); color: var(--danger); margin: 0; }
        .memory-forget-all { display: none; }
      `}</style>
    </div>
  );
}
