"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { saveAiSettingsAction } from "@/lib/jarvis-actions";

type State = { status: "idle" } | { status: "ok" } | { status: "error"; code: "db" | "invalid" | "noKey" };

async function action(_prev: State, formData: FormData): Promise<State> {
  const result = await saveAiSettingsAction(formData);
  return result.status === "ok" ? { status: "ok" } : { status: "error", code: result.code };
}

export function AiSettingsForm({ configured }: { configured: boolean }) {
  const t = useTranslations("jarvis");
  const [state, formAction, pending] = useActionState<State, FormData>(action, { status: "idle" });

  return (
    <article className="settings-card ai-card">
      <h2 className="settings-card-title">{t("aiSettingsTitle")}</h2>
      <p className="muted settings-note">{t("aiSettingsHint")}</p>
      <p className="ai-status" role="status">
        {configured ? `✓ ${t("aiConfigured")}` : t("aiNotConfigured")}
      </p>
      <form action={formAction} className="ai-form">
        <div>
          <label className="label" htmlFor="ai-base">Base URL</label>
          <input id="ai-base" name="baseUrl" className="field" placeholder="https://generativelanguage.googleapis.com/v1beta/openai" />
        </div>
        <div>
          <label className="label" htmlFor="ai-model">Model</label>
          <input id="ai-model" name="model" className="field" placeholder="gemini-2.5-flash" />
        </div>
        <div>
          <label className="label" htmlFor="ai-key">API key</label>
          <input id="ai-key" name="apiKey" type="password" className="field" placeholder="••••••••" autoComplete="off" />
        </div>
        <button type="submit" className="btn btn-primary ai-save" disabled={pending}>
          {pending ? "..." : t("saveAi")}
        </button>
        <p className="ai-message" role="status" aria-live="polite">
          {state.status === "ok" ? t("aiSaved") : null}
          {state.status === "error" && state.code === "noKey" ? t("aiNoKey") : null}
          {state.status === "error" && state.code === "db" ? t("aiDbError") : null}
          {state.status === "error" && state.code === "invalid" ? t("aiInvalid") : null}
        </p>
      </form>
      <style>{`
        .ai-card .settings-card-title { font-size: 1rem; }
        .ai-form { display: grid; gap: var(--space-3); }
        .ai-status { font-size: var(--text-sm); color: var(--muted); }
        .ai-save { justify-self: start; }
        .ai-message { font-size: var(--text-sm); color: var(--muted); min-height: 1.25em; }
      `}</style>
    </article>
  );
}
