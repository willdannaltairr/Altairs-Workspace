"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { saveIntegrationAction, clearIntegrationAction } from "@/lib/integrations-actions";
import { PROVIDERS, type IntegrationStat, type IntegrationStatus } from "@/lib/integration-types";

export function IntegrationsPanel({ status, stats, encryptionReady }: { status: IntegrationStatus; stats: IntegrationStat[]; encryptionReady: boolean }) {
  const t = useTranslations("life");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(promise: Promise<{ status: string; code?: string }>) {
    startTransition(async () => {
      const result = await promise;
      if (result.status === "error") {
        setError(result.code === "noKey" ? t("encryptionMissing") : t("invalidMsg"));
        return;
      }
      setError(null);
      router.refresh();
    });
  }

  return (
    <div className="integrations-wrap">
      <p className="muted integrations-hint">{t("integrationsHint")}</p>
      {!encryptionReady ? (
        <p className="integrations-warn" role="status">{t("encryptionMissing")}</p>
      ) : null}

      <div className="integration-grid">
        {PROVIDERS.map((provider) => {
          const stat = stats.find((s) => s.provider === provider);
          const current = status[provider];
          return (
            <article key={provider} className="integration-card">
              <header className="integration-head">
                <h3 className="integration-name">{provider}</h3>
                <span className="muted integration-user">{current.username ?? "—"}</span>
              </header>
              {stat ? (
                <p className={stat.ok ? "stat-ok" : "stat-bad"}>
                  {stat.headline}
                  <span className="muted stat-detail"> · {stat.detail}</span>
                </p>
              ) : (
                <p className="muted stat-empty">{t("notConnected")}</p>
              )}
              <form
                className="integration-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(saveIntegrationAction(new FormData(e.currentTarget)));
                }}
              >
                <input type="hidden" name="provider" value={provider} />
                <input name="username" className="field" placeholder={t("username")} aria-label={t("username")} maxLength={100} defaultValue={current.username ?? ""} />
                <input name="token" type="password" className="field" placeholder={current.hasToken ? "••••••" : t("tokenOptional")} aria-label={t("tokenOptional")} maxLength={500} autoComplete="off" />
                <div className="integration-actions">
                  <button type="submit" className="btn btn-primary inline-btn" disabled={pending}>{t("save")}</button>
                  {current.username ? (
                    <button
                      type="button"
                      className="btn btn-ghost inline-btn integration-clear"
                      disabled={pending}
                      onClick={() => run(clearIntegrationAction(provider))}
                      aria-label={t("disconnect")}
                    >
                      <Trash2 size={13} aria-hidden="true" /> {t("disconnect")}
                    </button>
                  ) : null}
                </div>
              </form>
            </article>
          );
        })}
      </div>

      {error ? <p className="integrations-error" role="alert">{error}</p> : null}

      <style>{`
        .integrations-wrap { display: grid; gap: var(--space-4); }
        .integrations-hint, .integrations-warn { font-size: var(--text-sm); margin: 0; }
        .integrations-warn { color: var(--warning); }
        .integration-grid { display: grid; gap: var(--space-4); }
        .integration-card { display: grid; gap: var(--space-3); padding: var(--space-5, 20px); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); align-content: start; }
        .integration-head { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-2); text-transform: capitalize; }
        .integration-name { font-size: 1.0625rem; }
        .integration-user { font-size: var(--text-xs); }
        .stat-ok { font-size: var(--text-sm); margin: 0; }
        .stat-bad { font-size: var(--text-sm); margin: 0; color: var(--warning); }
        .stat-detail { font-size: var(--text-xs); }
        .stat-empty { font-size: var(--text-sm); margin: 0; }
        .integration-form { display: grid; gap: var(--space-2); }
        .integration-actions { display: flex; gap: var(--space-2); flex-wrap: wrap; }
        .inline-btn { min-height: 38px; font-size: var(--text-xs); }
        .integration-clear { color: var(--danger); }
        .integrations-error { font-size: var(--text-sm); color: var(--danger); margin: 0; }
        @media (min-width: 900px) { .integration-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      `}</style>
    </div>
  );
}
