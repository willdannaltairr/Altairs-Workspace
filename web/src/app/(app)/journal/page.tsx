import { getTranslations } from "next-intl/server";
import { getTodayDate, getJournal, DOMAINS } from "@/lib/daily";
import { Panel, EmptyLine, formatDateLong } from "@/components/dashboard/widgets";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { JournalForm } from "@/components/daily/journal-form";

export const metadata = { title: "Jurnal" };
export const dynamic = "force-dynamic";

export default async function JournalPage() {
  const nav = await getTranslations("nav");
  const t = await getTranslations("daily");
  const setupT = await getTranslations("setup");
  const date = await getTodayDate();
  const result = await getJournal(date);

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Daily OS</p>
          <h1 className="daily-title">{nav("journal")}</h1>
          <p className="muted daily-date">{formatDateLong(new Date(`${date}T12:00:00`))}</p>
        </div>
        <style>{`
          .daily-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
          .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
          .daily-date { font-size: var(--text-sm); margin-top: var(--space-1); text-transform: capitalize; }
          .journal-recent { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-4); }
          .journal-recent li { display: grid; gap: 2px; font-size: var(--text-sm); padding-bottom: var(--space-3); border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent); }
          .journal-recent li:last-child { border-bottom: none; padding-bottom: 0; }
          .journal-scores-line { font-size: var(--text-xs); color: var(--muted); }
        `}</style>
      </header>

      {result.state !== "ready" ? (
        <SetupChecklist reason={result.state === "unconfigured" ? setupT("unconfigured") : result.message} />
      ) : (
        <>
          <Panel title={nav("journal")}>
            <JournalForm today={result.data.today} />
          </Panel>
          <Panel title={t("recentEntries")}>
            {result.data.recent.length === 0 ? (
              <EmptyLine>{t("emptyList")}</EmptyLine>
            ) : (
              <ul className="journal-recent">
                {result.data.recent.map((entry) => (
                  <li key={entry.date}>
                    <strong>{formatDateLong(new Date(`${entry.date}T12:00:00`))}</strong>
                    {entry.freeText ? <span>{entry.freeText}</span> : null}
                    {entry.win ? <span className="muted">{t("winDay")}: {entry.win}</span> : null}
                    {entry.lesson ? <span className="muted">{t("lessonDay")}: {entry.lesson}</span> : null}
                    <span className="journal-scores-line">
                      {DOMAINS.filter((d) => entry.scores[d] != null).map((d) => `${d} ${entry.scores[d]}`).join(" · ")}
                      {entry.mood ? ` · mood ${entry.mood}` : ""}
                      {entry.energy ? ` · ${entry.energy}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      )}
    </>
  );
}
