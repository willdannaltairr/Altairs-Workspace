import { db } from "./db";
import { getTodayDate } from "./daily";

/** Jalankan transaksi berulang yang jatuh tempo. Dipakai action UI dan cron dispatch. */
export async function runDueRecurring(): Promise<number> {
  const client = db();
  if (!client) return 0;
  const due = await client<Array<{ id: string; account_id: string; category_id: string | null; kind: string; amount: number; note: string | null; rrule: string }>>`
    select id::text as id, account_id::text as account_id, category_id::text as category_id,
           kind::text as kind, amount, note, rrule
    from recurring_transactions
    where active and next_run_at <= now()
    limit 20
  `;
  const date = await getTodayDate();
  for (const row of due) {
    await client`
      insert into transactions (account_id, category_id, kind, amount, date, note)
      values (${row.account_id}::uuid, ${row.category_id}::uuid, ${row.kind}::tx_kind_t, ${row.amount}, ${date}::date, ${row.note})
    `;
    const weekly = row.rrule.includes("WEEKLY");
    await client`
      update recurring_transactions
      set next_run_at = now() + ${weekly ? "interval '7 days'" : "interval '1 month'"}
      where id = ${row.id}::uuid
    `;
  }
  return due.length;
}
