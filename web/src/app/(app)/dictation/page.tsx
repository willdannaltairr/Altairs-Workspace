import { getTranslations } from "next-intl/server";
import { Panel } from "@/components/dashboard/widgets";
import { DictationPanel } from "@/components/dictation/dictation-panel";

export const metadata = { title: "Dikte" };
export const dynamic = "force-dynamic";

export default async function DictationPage() {
  const t = await getTranslations("notes");

  return (
    <>
      <header>
        <p className="eyebrow">Quick capture</p>
        <h1 className="dictation-title">{t("dictateStart")}</h1>
        <p className="muted dictation-sub">{t("dictateHint")}</p>
        <style>{`
          .dictation-title { font-size: clamp(1.5rem, 3vw, 2rem); margin-top: var(--space-1); }
          .dictation-sub { font-size: var(--text-sm); max-width: 56ch; margin-top: var(--space-2); }
        `}</style>
      </header>
      <Panel title={t("dictateStart")}>
        <DictationPanel />
      </Panel>
    </>
  );
}
