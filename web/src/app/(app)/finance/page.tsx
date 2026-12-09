import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getTodayDate } from "@/lib/daily";
import { getFinance } from "@/lib/life";
import { Panel } from "@/components/dashboard/widgets";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { FinancePanel } from "@/components/life/finance-panel";

export const metadata = { title: "Keuangan" };
export const dynamic = "force-dynamic";

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const nav = await getTranslations("nav");
  const t = await getTranslations("life");
  const setupT = await getTranslations("setup");
  const params = await searchParams;
  const date = await getTodayDate();
  const month = /^\d{4}-\d{2}$/.test(params.month ?? "") ? (params.month as string) : date.slice(0, 7);
  const result = await getFinance(`${month}-01`);

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Life OS</p>
          <h1 className="daily-title">{nav("finance")}</h1>
        </div>
        <nav className="fin-month-nav" aria-label={t("month")}>
          <Link href={`/finance?month=${shiftMonth(month, -1)}`} className="btn btn-ghost fin-month-btn">←</Link>
          <span className="fin-month-label">{month}</span>
          <Link href={`/finance?month=${shiftMonth(month, 1)}`} className="btn btn-ghost fin-month-btn">→</Link>
        </nav>
        <style>{`
          .daily-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
          .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
          .fin-month-nav { display: flex; align-items: center; gap: var(--space-2); }
          .fin-month-btn { min-height: 38px; min-width: 44px; padding: 0; }
          .fin-month-label { font-variant-numeric: tabular-nums; font-weight: 600; }
        `}</style>
      </header>

      {result.state !== "ready" ? (
        <SetupChecklist reason={result.state === "unconfigured" ? setupT("unconfigured") : result.message} />
      ) : (
        <Panel title={nav("finance")}>
          <FinancePanel
            accounts={result.data.accounts}
            categories={result.data.categories}
            transactions={result.data.transactions}
            budgets={result.data.budgets}
            recurring={result.data.recurring}
            monthly={result.data.monthly}
            today={date}
          />
        </Panel>
      )}
    </>
  );
}
