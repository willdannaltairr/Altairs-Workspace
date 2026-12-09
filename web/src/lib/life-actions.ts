"use server";

import { revalidatePath } from "next/cache";
import { db } from "./db";
import { getTodayDate } from "./daily";
import { DOMAINS } from "./daily-types";
import { z } from "zod";

export type LifeActionResult =
  | { status: "ok"; id?: string }
  | { status: "error"; code: "db" | "invalid" };

const ok: LifeActionResult = { status: "ok" };
const dbError: LifeActionResult = { status: "error", code: "db" };
const invalid: LifeActionResult = { status: "error", code: "invalid" };
const uuidSchema = z.uuid();

function revalidateLife() {
  for (const path of ["/goals", "/projects", "/plan", "/becoming", "/reviews", "/finance", "/showcase", "/protocols", "/"]) {
    revalidatePath(path);
  }
}

function str(form: FormData, key: string, max = 500): string {
  return String(form.get(key) ?? "").trim().slice(0, max);
}
function optUuid(form: FormData, key: string): string | null {
  const raw = str(form, key, 100);
  return uuidSchema.safeParse(raw).success ? raw : null;
}
function optDate(form: FormData, key: string): string | null {
  const raw = str(form, key, 20);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}

// ---------------------------------------------------------------------------
// Goals & milestones
// ---------------------------------------------------------------------------

export async function createGoalAction(formData: FormData): Promise<LifeActionResult> {
  const title = str(formData, "title", 300);
  const domainRaw = str(formData, "domain", 30);
  const horizonRaw = str(formData, "horizon", 30);
  if (!title || !(DOMAINS as readonly string[]).includes(domainRaw)) return invalid;
  const horizon = ["life", "ten_year", "three_year", "one_year", "quarter", "month", "week"].includes(horizonRaw) ? horizonRaw : "one_year";
  const client = db();
  if (!client) return dbError;
  try {
    const rows = await client<Array<{ id: string }>>`
      insert into goals (parent_id, title, description, domain, horizon, target_date)
      values (${optUuid(formData, "parentId")}::uuid, ${title}, ${str(formData, "description", 2000) || null},
              ${domainRaw}::domain_t, ${horizon}::horizon_t, ${optDate(formData, "targetDate")}::date)
      returning id::text as id
    `;
    revalidateLife();
    return { status: "ok", id: rows[0].id };
  } catch {
    return dbError;
  }
}

export async function setGoalProgressAction(goalId: string, progress: number): Promise<LifeActionResult> {
  if (!uuidSchema.safeParse(goalId).success || progress < 0 || progress > 100) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      update goals set progress = ${progress},
        status = case when ${progress} >= 100 then 'done'::goal_status_t else status end,
        completed_at = case when ${progress} >= 100 then now() else completed_at end
      where id = ${goalId}::uuid
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

export async function addGoalMilestoneAction(formData: FormData): Promise<LifeActionResult> {
  const goalId = optUuid(formData, "goalId");
  const title = str(formData, "title", 300);
  if (!goalId || !title) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into goal_milestones (goal_id, title, due_date)
      values (${goalId}::uuid, ${title}, ${optDate(formData, "dueDate")}::date)
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

export async function toggleMilestoneAction(kind: "goal" | "project", id: string, done: boolean): Promise<LifeActionResult> {
  if (!uuidSchema.safeParse(id).success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    if (kind === "goal") {
      await client`update goal_milestones set done_at = ${done ? new Date().toISOString() : null} where id = ${id}::uuid`;
    } else {
      await client`update project_milestones set done_at = ${done ? new Date().toISOString() : null} where id = ${id}::uuid`;
    }
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export async function createProjectAction(formData: FormData): Promise<LifeActionResult> {
  const name = str(formData, "name", 300);
  if (!name) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    const rows = await client<Array<{ id: string }>>`
      insert into projects (goal_id, name, description, status, repo_url, site_url, started_at)
      values (${optUuid(formData, "goalId")}::uuid, ${name}, ${str(formData, "description", 2000) || null},
              'active', ${str(formData, "repoUrl", 500) || null}, ${str(formData, "siteUrl", 500) || null}, current_date)
      returning id::text as id
    `;
    revalidateLife();
    return { status: "ok", id: rows[0].id };
  } catch {
    return dbError;
  }
}

export async function setProjectProgressAction(projectId: string, progress: number): Promise<LifeActionResult> {
  if (!uuidSchema.safeParse(projectId).success || progress < 0 || progress > 100) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      update projects set progress = ${progress},
        status = case when ${progress} >= 100 then 'shipped'::project_status_t else status end,
        shipped_at = case when ${progress} >= 100 then current_date else shipped_at end
      where id = ${projectId}::uuid
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

export async function addProjectMilestoneAction(formData: FormData): Promise<LifeActionResult> {
  const projectId = optUuid(formData, "projectId");
  const title = str(formData, "title", 300);
  if (!projectId || !title) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into project_milestones (project_id, title, due_date)
      values (${projectId}::uuid, ${title}, ${optDate(formData, "dueDate")}::date)
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

export async function addProjectUpdateAction(formData: FormData): Promise<LifeActionResult> {
  const projectId = optUuid(formData, "projectId");
  const summary = str(formData, "summary", 2000);
  if (!projectId || !summary) return invalid;
  const progressRaw = str(formData, "progress", 10);
  const progress = progressRaw ? Number.parseInt(progressRaw, 10) : null;
  if (progress != null && (Number.isNaN(progress) || progress < 0 || progress > 100)) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    const date = await getTodayDate();
    await client`
      insert into project_updates (project_id, date, summary, progress, blockers)
      values (${projectId}::uuid, ${date}::date, ${summary}, ${progress}, ${str(formData, "blockers", 2000) || null})
    `;
    if (progress != null) {
      await client`update projects set progress = ${progress} where id = ${projectId}::uuid`;
    }
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

// ---------------------------------------------------------------------------
// Personalities, niches, hobbies, protocols, reviews
// ---------------------------------------------------------------------------

export async function setActivePersonalityAction(personalityId: string): Promise<LifeActionResult> {
  if (!uuidSchema.safeParse(personalityId).success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into app_settings (id, active_personality_id) values (true, ${personalityId}::uuid)
      on conflict (id) do update set active_personality_id = excluded.active_personality_id
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

export async function createPersonalityAction(formData: FormData): Promise<LifeActionResult> {
  const name = str(formData, "name", 200);
  if (!name) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into personalities (name, archetype, when_to_use, principles, directives)
      values (${name}, ${str(formData, "archetype", 500) || null}, ${str(formData, "whenToUse", 1000) || null},
              ${formData.getAll("principle").map(String).map((s) => s.trim()).filter(Boolean).slice(0, 20)}::text[],
              ${JSON.stringify({ act: [], think: [], do: [] })}::jsonb)
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

export async function createNicheAction(formData: FormData): Promise<LifeActionResult> {
  const name = str(formData, "name", 300);
  if (!name) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into niches (name, description, why, status)
      values (${name}, ${str(formData, "description", 2000) || null}, ${str(formData, "why", 2000) || null}, 'exploring')
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

export async function createHobbyAction(formData: FormData): Promise<LifeActionResult> {
  const name = str(formData, "name", 300);
  if (!name) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into hobbies (name, category, cadence, notes)
      values (${name}, ${str(formData, "category", 200) || null}, ${str(formData, "cadence", 200) || null}, ${str(formData, "notes", 2000) || null})
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

export async function toggleProtocolAction(protocolId: string): Promise<LifeActionResult> {
  if (!uuidSchema.safeParse(protocolId).success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    const date = await getTodayDate();
    const rows = await client<Array<{ id: string }>>`
      select id::text as id from protocol_logs where protocol_id = ${protocolId}::uuid and date = ${date}::date
    `;
    if (rows.length > 0) {
      await client`delete from protocol_logs where protocol_id = ${protocolId}::uuid and date = ${date}::date`;
    } else {
      await client`insert into protocol_logs (protocol_id, date) values (${protocolId}::uuid, ${date}::date)`;
      await client`select award_xp('protocol', ${protocolId}, 2, ${date}::date)`;
    }
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

export async function saveReviewAction(formData: FormData): Promise<LifeActionResult> {
  const kind = str(formData, "kind", 20);
  if (!["weekly", "monthly", "quarterly"].includes(kind)) return invalid;
  const start = optDate(formData, "periodStart");
  const end = optDate(formData, "periodEnd");
  if (!start || !end || end < start) return invalid;
  const scores: Record<string, number> = {};
  for (const domain of DOMAINS) {
    const raw = str(formData, `score-${domain}`, 10);
    if (!raw) continue;
    const n = Number.parseInt(raw, 10);
    if (Number.isNaN(n) || n < 1 || n > 10) return invalid;
    scores[domain] = n;
  }
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into reviews (kind, period_start, period_end, summary, wins, lessons, adjustments, scores)
      values (${kind}::review_kind_t, ${start}::date, ${end}::date,
              ${str(formData, "summary", 4000) || null}, ${str(formData, "wins", 4000) || null},
              ${str(formData, "lessons", 4000) || null}, ${str(formData, "adjustments", 4000) || null},
              ${JSON.stringify(scores)}::jsonb)
      on conflict (kind, period_start) do update set
        period_end = excluded.period_end, summary = excluded.summary, wins = excluded.wins,
        lessons = excluded.lessons, adjustments = excluded.adjustments, scores = excluded.scores
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

// ---------------------------------------------------------------------------
// Finance
// ---------------------------------------------------------------------------

export async function createAccountAction(formData: FormData): Promise<LifeActionResult> {
  const name = str(formData, "name", 200);
  const kindRaw = str(formData, "kind", 30);
  const kind = ["cash", "bank", "ewallet", "investment", "other"].includes(kindRaw) ? kindRaw : "cash";
  const opening = Number(str(formData, "openingBalance", 30) || "0");
  if (!name || Number.isNaN(opening)) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into accounts (name, kind, opening_balance) values (${name}, ${kind}, ${opening})
      on conflict (name) do nothing
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

export async function createCategoryAction(formData: FormData): Promise<LifeActionResult> {
  const name = str(formData, "name", 200);
  const kind = str(formData, "kind", 20);
  if (!name || !["income", "expense"].includes(kind)) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into categories (name, kind) values (${name}, ${kind})
      on conflict (kind, name) do nothing
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

const txSchema = z.object({
  accountId: z.uuid(),
  categoryId: z.uuid().nullable(),
  kind: z.enum(["income", "expense", "transfer"]),
  amount: z.coerce.number().positive().max(1_000_000_000_000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().trim().max(500).optional(),
  transferAccountId: z.uuid().nullable(),
});

export async function createTransactionAction(formData: FormData): Promise<LifeActionResult> {
  const parsed = txSchema.safeParse({
    accountId: formData.get("accountId"),
    categoryId: optUuid(formData, "categoryId"),
    kind: formData.get("kind") ?? "expense",
    amount: formData.get("amount"),
    date: (formData.get("date") as string) || undefined,
    note: str(formData, "note", 500) || undefined,
    transferAccountId: optUuid(formData, "transferAccountId"),
  });
  if (!parsed.success) return invalid;
  const p = parsed.data;
  if (p.kind === "transfer" && (!p.transferAccountId || p.transferAccountId === p.accountId)) return invalid;
  if (p.kind !== "transfer" && p.transferAccountId) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into transactions (account_id, category_id, kind, amount, date, note, transfer_account_id)
      values (${p.accountId}::uuid, ${p.categoryId}::uuid, ${p.kind}::tx_kind_t, ${p.amount},
              ${p.date}::date, ${p.note ?? null}, ${p.transferAccountId}::uuid)
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

export async function deleteTransactionAction(txId: string): Promise<LifeActionResult> {
  if (!uuidSchema.safeParse(txId).success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`delete from transactions where id = ${txId}::uuid`;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

export async function setBudgetAction(formData: FormData): Promise<LifeActionResult> {
  const categoryId = optUuid(formData, "categoryId");
  const month = optDate(formData, "month");
  const amount = Number(str(formData, "amount", 30));
  if (!categoryId || !month || Number.isNaN(amount) || amount < 0) return invalid;
  const monthFirst = `${month.slice(0, 8)}01`;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into budgets (category_id, month, amount) values (${categoryId}::uuid, ${monthFirst}::date, ${amount})
      on conflict (category_id, month) do update set amount = excluded.amount
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

export async function createRecurringAction(formData: FormData): Promise<LifeActionResult> {
  const accountId = optUuid(formData, "accountId");
  const amount = Number(str(formData, "amount", 30));
  const kindRaw = str(formData, "kind", 20);
  if (!accountId || Number.isNaN(amount) || amount <= 0 || !["income", "expense"].includes(kindRaw)) return invalid;
  const freq = str(formData, "freq", 20) === "weekly" ? "WEEKLY" : "MONTHLY";
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into recurring_transactions (account_id, category_id, kind, amount, note, rrule, next_run_at)
      values (${accountId}::uuid, ${optUuid(formData, "categoryId")}::uuid, ${kindRaw}::tx_kind_t, ${amount},
              ${str(formData, "note", 500) || null}, ${`FREQ=${freq}`}, now())
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

/** Jalankan transaksi berulang yang sudah jatuh tempo (juga dipanggil cron Fase 7). */
export async function runDueRecurringAction(): Promise<LifeActionResult> {
  const client = db();
  if (!client) return dbError;
  try {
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
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

// ---------------------------------------------------------------------------
// Showcase
// ---------------------------------------------------------------------------

export async function createShowcaseAction(formData: FormData): Promise<LifeActionResult> {
  const title = str(formData, "title", 300);
  const url = str(formData, "url", 500);
  if (!title || !url) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into showcase_sites (title, url, description, status, tech)
      values (${title}, ${url}, ${str(formData, "description", 2000) || null}, 'live',
              ${str(formData, "tech", 500).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20)}::text[])
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

export async function createSocialAction(formData: FormData): Promise<LifeActionResult> {
  const platform = str(formData, "platform", 100);
  const url = str(formData, "url", 500);
  if (!platform || !url) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into social_links (platform, label, handle, url)
      values (${platform}, ${str(formData, "label", 200) || null}, ${str(formData, "handle", 200) || null}, ${url})
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}

export async function createPortfolioAction(formData: FormData): Promise<LifeActionResult> {
  const title = str(formData, "title", 300);
  if (!title) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into portfolio_entries (title, summary, url, tags)
      values (${title}, ${str(formData, "summary", 2000) || null}, ${str(formData, "url", 500) || null},
              ${str(formData, "tags", 500).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20)}::text[])
    `;
    revalidateLife();
    return ok;
  } catch {
    return dbError;
  }
}
