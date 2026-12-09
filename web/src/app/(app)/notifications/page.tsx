import { getTranslations } from "next-intl/server";
import { getNotificationsData } from "@/lib/notifications-data";
import { Panel } from "@/components/dashboard/widgets";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { NotificationsPanel } from "@/components/notifications/notifications-panel";

export const metadata = { title: "Notifikasi" };
export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const t = await getTranslations("life");
  const setupT = await getTranslations("setup");
  const result = await getNotificationsData();

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Life OS</p>
          <h1 className="daily-title">{t("notifications")}</h1>
        </div>
        <style>{`.daily-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); } .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }`}</style>
      </header>
      {result.state !== "ready" ? (
        <SetupChecklist reason={result.state === "unconfigured" ? setupT("unconfigured") : result.message} />
      ) : (
        <Panel title={t("notifications")}>
          <NotificationsPanel notifications={result.data.notifications} reminders={result.data.reminders} />
        </Panel>
      )}
    </>
  );
}
