import { getTranslations } from "next-intl/server";
import { getIntegrationStatus, fetchIntegrations } from "@/lib/integrations";
import { isEncryptionConfigured } from "@/lib/crypto";
import { Panel } from "@/components/dashboard/widgets";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { IntegrationsPanel } from "@/components/life/integrations-panel";

export const metadata = { title: "Integrasi" };
export const dynamic = "force-dynamic";

export default async function IntegrationsPage() {
  const t = await getTranslations("life");
  const setupT = await getTranslations("setup");
  const statusRes = await getIntegrationStatus();
  const stats = statusRes.state === "ready" ? await fetchIntegrations() : [];

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Life OS</p>
          <h1 className="daily-title">{t("integrations")}</h1>
        </div>
        <style>{`.daily-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); } .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }`}</style>
      </header>

      {statusRes.state !== "ready" ? (
        <SetupChecklist reason={statusRes.state === "unconfigured" ? setupT("unconfigured") : statusRes.message} />
      ) : (
        <Panel title={t("integrations")}>
          <IntegrationsPanel status={statusRes.data} stats={stats} encryptionReady={isEncryptionConfigured()} />
        </Panel>
      )}
    </>
  );
}
