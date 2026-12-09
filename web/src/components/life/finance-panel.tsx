"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Plus, ReceiptText, Trash2 } from "lucide-react";
import {
  createAccountAction,
  createCategoryAction,
  createTransactionAction,
  deleteTransactionAction,
  setBudgetAction,
  createRecurringAction,
  runDueRecurringAction,
} from "@/lib/life-actions";
import { formatIdr } from "@/components/dashboard/widgets";
import type { AccountRow, BudgetRow, CategoryRow, RecurringRow, TxRow } from "@/lib/life";

type ReceiptResult = { merchant: string | null; date: string | null; total: number | null; items: Array<{ name: string; price: number }>; note?: string };

export function FinancePanel({
  accounts,
  categories,
  transactions,
  budgets,
  recurring,
  monthly,
  today,
}: {
  accounts: AccountRow[];
  categories: CategoryRow[];
  transactions: TxRow[];
  budgets: BudgetRow[];
  recurring: RecurringRow[];
  monthly: Array<{ month: string; income: number; expense: number }>;
  today: string;
}) {
  const t = useTranslations("life");
  const d = useTranslations("daily");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptResult | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const netWorth = accounts.reduce((sum, a) => sum + a.balance, 0);
  const maxMonthly = Math.max(1, ...monthly.map((m) => Math.max(m.income, m.expense)));

  function run(promise: Promise<{ status: string; code?: string }>, after?: () => void) {
    startTransition(async () => {
      const result = await promise;
      if (result.status === "error") {
        setError(result.code === "db" ? d("dbErrorMsg") : d("invalidMsg"));
        return;
      }
      setError(null);
      after?.();
      router.refresh();
    });
  }

  async function scanReceipt(file: File) {
    setScanning(true);
    setReceiptError(null);
    setReceipt(null);
    try {
      const form = new FormData();
      form.set("image", file);
      const response = await fetch("/api/finance/scan-receipt", { method: "POST", body: form });
      const data = (await response.json().catch(() => null)) as (ReceiptResult & { error?: string }) | null;
      if (!response.ok) {
        setReceiptError(data?.error ?? t("scanFailed"));
        return;
      }
      setReceipt(data);
    } catch {
      setReceiptError(t("scanFailed"));
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="finance-wrap">
      <section className="finance-stats" aria-label={t("finance")}>
        <div className="fin-stat">
          <p className="eyebrow">{t("netWorth")}</p>
          <p className="fin-value">{formatIdr(netWorth)}</p>
        </div>
        <div className="fin-stat">
          <p className="eyebrow">{t("accounts")}</p>
          <p className="fin-value">{accounts.length}</p>
        </div>
        <div className="fin-stat">
          <p className="eyebrow">{t("thisMonth")}</p>
          <p className="fin-value">{formatIdr(monthly[monthly.length - 1] ? monthly[monthly.length - 1].income - monthly[monthly.length - 1].expense : 0)}</p>
        </div>
      </section>

      {monthly.length > 0 ? (
        <section className="fin-card" aria-label={t("cashflowChart")}>
          <h3 className="fin-h">{t("cashflowChart")}</h3>
          <ul className="chart-rows">
            {monthly.map((m) => (
              <li key={m.month} className="chart-row">
                <span className="chart-month">{m.month}</span>
                <span className="chart-bars">
                  <span className="chart-bar chart-in" style={{ width: `${Math.round((m.income / maxMonthly) * 100)}%` }} title={`${t("income")} ${formatIdr(m.income)}`} />
                  <span className="chart-bar chart-out" style={{ width: `${Math.round((m.expense / maxMonthly) * 100)}%` }} title={`${t("expense")} ${formatIdr(m.expense)}`} />
                </span>
                <span className="muted chart-net">{formatIdr(m.income - m.expense)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="finance-grid">
        <section className="fin-card" aria-label={t("accounts")}>
          <h3 className="fin-h">{t("accounts")}</h3>
          {accounts.length === 0 ? <p className="muted fin-empty">{d("emptyList")}</p> : (
            <ul className="fin-rows">
              {accounts.map((a) => (
                <li key={a.id} className="fin-row">
                  <span className="fin-row-main">{a.name}<span className="muted fin-sub">{a.kind} · {a.currency}</span></span>
                  <span className={a.balance < 0 ? "fin-neg" : "fin-pos"}>{formatIdr(a.balance)}</span>
                </li>
              ))}
            </ul>
          )}
          <form className="inline-form" onSubmit={(e) => { e.preventDefault(); run(createAccountAction(new FormData(e.currentTarget)), () => e.currentTarget.reset()); }}>
            <input name="name" className="field inline-input" placeholder={t("account")} aria-label={t("account")} required maxLength={200} />
            <select name="kind" className="field inline-select" aria-label={t("kind")}>
              {["cash", "bank", "ewallet", "investment", "other"].map((k) => (<option key={k} value={k}>{k}</option>))}
            </select>
            <input name="openingBalance" type="number" step="any" className="field inline-minutes" placeholder="0" aria-label={t("opening")} />
            <button type="submit" className="btn btn-ghost inline-btn" disabled={pending}><Plus size={13} aria-hidden="true" /> {t("account")}</button>
          </form>
        </section>

        <section className="fin-card" aria-label={t("budgets")}>
          <h3 className="fin-h">{t("budgets")}</h3>
          {budgets.length === 0 ? <p className="muted fin-empty">{d("emptyList")}</p> : (
            <ul className="fin-rows">
              {budgets.map((b) => {
                const pct = b.amount > 0 ? Math.min(100, Math.round((b.spent / b.amount) * 100)) : 0;
                return (
                  <li key={b.categoryId} className="budget-row">
                    <span className="fin-row-main">
                      {b.category}
                      <span className="progress budget-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                        <span style={{ width: `${pct}%` }} />
                      </span>
                    </span>
                    <span className="muted">{formatIdr(b.spent)} / {formatIdr(b.amount)}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <form className="inline-form" onSubmit={(e) => { e.preventDefault(); run(setBudgetAction(new FormData(e.currentTarget)), () => e.currentTarget.reset()); }}>
            <select name="categoryId" className="field inline-select" required aria-label={t("categories")}>
              <option value="">—</option>
              {categories.filter((c) => c.kind === "expense").map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
            </select>
            <input name="month" type="month" className="field inline-date" defaultValue={today.slice(0, 7)} required aria-label={t("month")} />
            <input name="amount" type="number" min={0} step="any" className="field inline-minutes" placeholder={t("amount")} aria-label={t("amount")} required />
            <button type="submit" className="btn btn-ghost inline-btn" disabled={pending}>{t("budgets")}</button>
          </form>
          <form className="inline-form" onSubmit={(e) => { e.preventDefault(); run(createCategoryAction(new FormData(e.currentTarget)), () => e.currentTarget.reset()); }}>
            <input name="name" className="field inline-input" placeholder={t("category")} aria-label={t("category")} required maxLength={200} />
            <select name="kind" className="field inline-select" aria-label={t("kind")}>
              <option value="expense">{t("expense")}</option>
              <option value="income">{t("income")}</option>
            </select>
            <button type="submit" className="btn btn-ghost inline-btn" disabled={pending}><Plus size={13} aria-hidden="true" /> {t("category")}</button>
          </form>
        </section>
      </div>

      <section className="fin-card" aria-label={t("scanReceipt")}>
        <h3 className="fin-h"><ReceiptText size={16} aria-hidden="true" /> {t("scanReceipt")}</h3>
        <p className="muted fin-hint">{t("scanHint")}</p>
        <label className="btn btn-ghost scan-btn">
          {scanning ? "..." : t("scanReceipt")}
          <input
            type="file"
            accept="image/*"
            hidden
            disabled={scanning}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void scanReceipt(file);
              e.target.value = "";
            }}
          />
        </label>
        {receiptError ? <p className="fin-error" role="alert">{receiptError}</p> : null}
        {receipt ? (
          <div className="receipt-review">
            <p className="muted">{receipt.note}</p>
            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                run(createTransactionAction(new FormData(e.currentTarget)), () => setReceipt(null));
              }}
            >
              <input type="hidden" name="kind" value="expense" />
              <select name="accountId" className="field inline-select" required aria-label={t("account")}>
                <option value="">—</option>
                {accounts.map((a) => (<option key={a.id} value={a.id}>{a.name}</option>))}
              </select>
              <select name="categoryId" className="field inline-select" aria-label={t("category")}>
                <option value="">—</option>
                {categories.filter((c) => c.kind === "expense").map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
              </select>
              <input name="amount" type="number" step="any" min={0} className="field inline-minutes" defaultValue={receipt.total ?? ""} required aria-label={t("amount")} />
              <input name="date" type="date" className="field inline-date" defaultValue={receipt.date ?? today} required aria-label={t("date")} />
              <input name="note" className="field inline-input" defaultValue={receipt.merchant ?? ""} aria-label={t("note")} maxLength={500} />
              <button type="submit" className="btn btn-primary inline-btn" disabled={pending}>{d("save")}</button>
            </form>
            {receipt.items.length > 0 ? (
              <ul className="receipt-items">
                {receipt.items.map((item, i) => (
                  <li key={i}><span>{item.name}</span><span className="muted">{formatIdr(item.price)}</span></li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="fin-card" aria-label={t("addTransaction")}>
        <h3 className="fin-h">{t("addTransaction")}</h3>
        <form
          className="tx-form"
          onSubmit={(e) => {
            e.preventDefault();
            run(createTransactionAction(new FormData(e.currentTarget)), () => e.currentTarget.reset());
          }}
        >
          <div className="tx-grid">
            <label className="fin-field"><span>{t("kind")}</span>
              <select name="kind" className="field" defaultValue="expense">
                <option value="expense">{t("expense")}</option>
                <option value="income">{t("income")}</option>
                <option value="transfer">{t("transfer")}</option>
              </select>
            </label>
            <label className="fin-field"><span>{t("account")}</span>
              <select name="accountId" className="field" required>
                <option value="">—</option>
                {accounts.map((a) => (<option key={a.id} value={a.id}>{a.name}</option>))}
              </select>
            </label>
            <label className="fin-field"><span>{t("transferTo")}</span>
              <select name="transferAccountId" className="field">
                <option value="">—</option>
                {accounts.map((a) => (<option key={a.id} value={a.id}>{a.name}</option>))}
              </select>
            </label>
            <label className="fin-field"><span>{t("category")}</span>
              <select name="categoryId" className="field">
                <option value="">—</option>
                {categories.map((c) => (<option key={c.id} value={c.id}>{c.name} ({c.kind})</option>))}
              </select>
            </label>
            <label className="fin-field"><span>{t("amount")}</span>
              <input name="amount" type="number" step="any" min={0} className="field" required />
            </label>
            <label className="fin-field"><span>{t("date")}</span>
              <input name="date" type="date" className="field" defaultValue={today} required />
            </label>
            <label className="fin-field fin-wide"><span>{t("note")}</span>
              <input name="note" className="field" maxLength={500} />
            </label>
          </div>
          <button type="submit" className="btn btn-primary inline-btn" disabled={pending}>{d("create")}</button>
        </form>
      </section>

      <section className="fin-card" aria-label={t("transactions")}>
        <h3 className="fin-h">{t("transactions")}</h3>
        {transactions.length === 0 ? <p className="muted fin-empty">{d("emptyList")}</p> : (
          <ul className="fin-rows">
            {transactions.map((tx) => (
              <li key={tx.id} className="fin-row">
                <span className="fin-row-main">
                  {tx.note || tx.category || tx.kind}
                  <span className="muted fin-sub">{tx.date} · {tx.account}{tx.category && tx.note ? ` · ${tx.category}` : ""} · {tx.kind}</span>
                </span>
                <span className={tx.kind === "income" ? "fin-pos" : tx.kind === "expense" ? "fin-neg" : "muted"}>
                  {tx.kind === "income" ? "+" : tx.kind === "expense" ? "−" : ""}{formatIdr(tx.amount)}
                </span>
                <button type="button" className="fin-del" disabled={pending} onClick={() => run(deleteTransactionAction(tx.id))} aria-label={t("deleteTx")}>
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="fin-card" aria-label={t("recurring")}>
        <div className="fin-head-row">
          <h3 className="fin-h">{t("recurring")}</h3>
          <button type="button" className="btn btn-ghost inline-btn" disabled={pending} onClick={() => run(runDueRecurringAction())}>
            {t("runDue")}
          </button>
        </div>
        {recurring.length === 0 ? <p className="muted fin-empty">{d("emptyList")}</p> : (
          <ul className="fin-rows">
            {recurring.map((r) => (
              <li key={r.id} className="fin-row">
                <span className="fin-row-main">{r.note || r.kind}<span className="muted fin-sub">{r.rrule} · {r.account} · {r.nextRunAt.slice(0, 10)}</span></span>
                <span>{formatIdr(r.amount)}</span>
              </li>
            ))}
          </ul>
        )}
        <form className="inline-form" onSubmit={(e) => { e.preventDefault(); run(createRecurringAction(new FormData(e.currentTarget)), () => e.currentTarget.reset()); }}>
          <select name="accountId" className="field inline-select" required aria-label={t("account")}>
            <option value="">—</option>
            {accounts.map((a) => (<option key={a.id} value={a.id}>{a.name}</option>))}
          </select>
          <select name="kind" className="field inline-select" aria-label={t("kind")}>
            <option value="expense">{t("expense")}</option>
            <option value="income">{t("income")}</option>
          </select>
          <select name="freq" className="field inline-select" aria-label="RRULE">
            <option value="monthly">MONTHLY</option>
            <option value="weekly">WEEKLY</option>
          </select>
          <input name="amount" type="number" step="any" min={0} className="field inline-minutes" placeholder={t("amount")} aria-label={t("amount")} required />
          <input name="note" className="field inline-input" placeholder={t("note")} aria-label={t("note")} maxLength={500} />
          <button type="submit" className="btn btn-ghost inline-btn" disabled={pending}><Plus size={13} aria-hidden="true" /> {t("recurring")}</button>
        </form>
      </section>

      {error ? <p className="fin-error" role="alert">{error}</p> : null}

      <style>{`
        .finance-wrap { display: grid; gap: var(--space-5, 20px); }
        .fin-h { font-size: 1.0625rem; display: flex; align-items: center; gap: var(--space-2); }
        .fin-head-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; }
        .fin-hint { font-size: var(--text-xs); }
        .finance-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-3); }
        .fin-stat { display: grid; gap: 2px; padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); min-width: 0; }
        .fin-value { font-family: var(--font-display); font-size: 1.375rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .finance-grid { display: grid; gap: var(--space-5, 20px); }
        .fin-card { display: grid; gap: var(--space-3); padding: var(--space-5, 20px); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); align-content: start; }
        .fin-rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .fin-row { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-2) 0; border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent); font-size: var(--text-sm); }
        .fin-row:last-child { border-bottom: none; }
        .fin-row-main { display: grid; flex: 1; min-width: 0; }
        .fin-sub { font-size: var(--text-xs); }
        .fin-pos { color: var(--success); font-variant-numeric: tabular-nums; }
        .fin-neg { color: var(--danger); font-variant-numeric: tabular-nums; }
        .fin-empty { font-size: var(--text-sm); }
        .fin-error { font-size: var(--text-sm); color: var(--danger); }
        .fin-del { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 9px; border: 1px solid var(--border); background: var(--surface); color: var(--muted); cursor: pointer; flex: 0 0 auto; }
        .fin-del:hover { color: var(--danger); }
        .budget-row { display: grid; gap: var(--space-1); padding: var(--space-2) 0; border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent); font-size: var(--text-sm); }
        .budget-row:last-child { border-bottom: none; }
        .budget-bar { margin-top: 4px; height: 6px; border-radius: 999px; background: var(--surface-2); overflow: hidden; display: block; }
        .budget-bar > span { display: block; height: 100%; background: var(--accent); border-radius: inherit; }
        .chart-rows { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-2); }
        .chart-row { display: grid; grid-template-columns: 72px 1fr auto; align-items: center; gap: var(--space-3); font-size: var(--text-xs); }
        .chart-month { font-variant-numeric: tabular-nums; color: var(--muted); }
        .chart-bars { display: grid; gap: 3px; }
        .chart-bar { display: block; height: 7px; border-radius: 999px; min-width: 2px; }
        .chart-in { background: var(--success); }
        .chart-out { background: var(--danger); }
        .chart-net { font-variant-numeric: tabular-nums; }
        .inline-form { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; }
        .inline-input { flex: 1; min-width: 150px; min-height: 38px; }
        .inline-select { min-height: 38px; }
        .inline-date { min-height: 38px; }
        .inline-minutes { width: 130px; min-height: 38px; }
        .inline-btn { min-height: 38px; font-size: var(--text-xs); }
        .scan-btn { justify-self: start; cursor: pointer; }
        .receipt-review { display: grid; gap: var(--space-3); padding: var(--space-3); border: 1px solid var(--border); border-radius: var(--radius-control); background: var(--surface-2); }
        .receipt-items { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; font-size: var(--text-sm); }
        .receipt-items li { display: flex; justify-content: space-between; gap: var(--space-3); }
        .tx-form { display: grid; gap: var(--space-3); }
        .tx-grid { display: grid; gap: var(--space-3); }
        .fin-field { display: grid; gap: var(--space-1); font-size: var(--text-xs); color: var(--muted); min-width: 0; }
        @media (min-width: 640px) { .tx-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .fin-wide { grid-column: span 2; } }
        @media (min-width: 1024px) { .finance-grid { grid-template-columns: 1fr 1fr; } }
      `}</style>
    </div>
  );
}
