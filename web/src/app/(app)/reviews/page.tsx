import { getTranslations } from "next-intl/server";
import { getTodayDate } from "@/lib/daily";
import { getReviews, getReviewCompare } from "@/lib/life";
import { Panel } from "@/components/dashboard/widgets";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { ReviewsPanel } from "@/components/life/life-panels";

export const metadata = { title: "Review" };
export const dynamic = "force-dynamic";

export default async function ReviewsPage() {
  const nav = await getTranslations("nav");
  const t = await getTranslations("life");
  const setupT = await getTranslations("setup");
  const date = await getTodayDate();
  const [reviewsRes, compareRes] = await Promise.all([getReviews(), getReviewCompare(date)]);

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Life OS</p>
          <h1 className="daily-title">{nav("reviews")}</h1>
        </div>
        <style>{`
          .daily-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
          .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
          .compare-card { display: flex; flex-wrap: wrap; gap: var(--space-6); padding: var(--space-6); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); }
          .compare-stat { display: grid; gap: 2px; }
          .compare-value { font-family: var(--font-display); font-size: 1.75rem; }
          .compare-up { color: var(--success); }
          .compare-down { color: var(--danger); }
        `}</style>
      </header>

      {reviewsRes.state !== "ready" ? (
        <SetupChecklist reason={reviewsRes.state === "unconfigured" ? setupT("unconfigured") : reviewsRes.message} />
      ) : (
        <>
          {compareRes.state === "ready" ? (
            <section className="compare-card" aria-label={t("compareTitle")}>
              <div className="compare-stat">
                <p className="eyebrow">{t("thisWeek")}</p>
                <p className="compare-value">{compareRes.data.thisAvg ?? "—"}</p>
              </div>
              <div className="compare-stat">
                <p className="eyebrow">{t("prevWeek")}</p>
                <p className="compare-value">{compareRes.data.prevAvg ?? "—"}</p>
              </div>
              <div className="compare-stat">
                <p className="eyebrow">{t("delta")}</p>
                <p className={`compare-value${compareRes.data.delta == null ? "" : compareRes.data.delta >= 0 ? " compare-up" : " compare-down"}`}>
                  {compareRes.data.delta == null ? "—" : `${compareRes.data.delta > 0 ? "+" : ""}${compareRes.data.delta}`}
                </p>
              </div>
            </section>
          ) : null}
          <Panel title={nav("reviews")}>
            <ReviewsPanel reviews={reviewsRes.data} today={date} />
          </Panel>
        </>
      )}
    </>
  );
}
