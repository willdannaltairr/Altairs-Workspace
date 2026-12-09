import { db } from "./db";
import type { DailyResult } from "./daily-types";

function failure<T>(error: unknown): DailyResult<T> {
  return { state: "error", message: error instanceof Error ? error.message : String(error) };
}

// ---------------------------------------------------------------------------
// Goals & projects
// ---------------------------------------------------------------------------

export type MilestoneRow = { id: string; title: string; dueDate: string | null; done: boolean };
export type GoalRow = {
  id: string; parentId: string | null; title: string; description: string | null;
  domain: string; horizon: string; status: string; progress: number; targetDate: string | null;
  milestones: MilestoneRow[]; linkedTasksDone: number; linkedTasksTotal: number;
};

export async function getGoals(): Promise<DailyResult<GoalRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const goals = await client<
      Array<{
        id: string; parent_id: string | null; title: string; description: string | null;
        domain: string; horizon: string; status: string; progress: number; target_date: string | null;
        tasks_done: number; tasks_total: number;
      }>
    >`
      select g.id::text as id, g.parent_id::text as parent_id, g.title, g.description,
             g.domain::text as domain, g.horizon::text as horizon, g.status::text as status,
             g.progress, g.target_date::text as target_date,
             (select count(*)::int from tasks t where t.goal_id = g.id and t.status = 'done') as tasks_done,
             (select count(*)::int from tasks t where t.goal_id = g.id) as tasks_total
      from goals g
      order by g.horizon, g.sort_order, g.created_at
    `;
    const data: GoalRow[] = [];
    for (const g of goals) {
      const milestones = await client<Array<{ id: string; title: string; due_date: string | null; done: boolean }>>`
        select id::text as id, title, due_date::text as due_date, done_at is not null as done
        from goal_milestones where goal_id = ${g.id}::uuid order by sort_order, created_at
      `;
      data.push({
        id: g.id, parentId: g.parent_id, title: g.title, description: g.description,
        domain: g.domain, horizon: g.horizon, status: g.status, progress: g.progress,
        targetDate: g.target_date, milestones: milestones.map((m) => ({ id: m.id, title: m.title, dueDate: m.due_date, done: m.done })),
        linkedTasksDone: g.tasks_done, linkedTasksTotal: g.tasks_total,
      });
    }
    return { state: "ready", data };
  } catch (error) {
    return failure(error);
  }
}

export type ProjectUpdateRow = { id: string; date: string; summary: string; progress: number | null; blockers: string | null };
export type ProjectRow = {
  id: string; name: string; description: string | null; status: string; progress: number;
  repoUrl: string | null; siteUrl: string | null; goalTitle: string | null;
  milestones: MilestoneRow[]; updates: ProjectUpdateRow[];
};

export async function getProjects(): Promise<DailyResult<ProjectRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const projects = await client<
      Array<{ id: string; name: string; description: string | null; status: string; progress: number; repo_url: string | null; site_url: string | null; goal_title: string | null }>
    >`
      select p.id::text as id, p.name, p.description, p.status::text as status, p.progress,
             p.repo_url, p.site_url, g.title as goal_title
      from projects p left join goals g on g.id = p.goal_id
      order by p.status = 'active' desc, p.created_at desc
    `;
    const data: ProjectRow[] = [];
    for (const p of projects) {
      const milestones = await client<Array<{ id: string; title: string; due_date: string | null; done: boolean }>>`
        select id::text as id, title, due_date::text as due_date, done_at is not null as done
        from project_milestones where project_id = ${p.id}::uuid order by sort_order, created_at
      `;
      const updates = await client<Array<{ id: string; date: string; summary: string; progress: number | null; blockers: string | null }>>`
        select id::text as id, date::text as date, summary, progress, blockers
        from project_updates where project_id = ${p.id}::uuid order by date desc limit 5
      `;
      data.push({ ...p, status: p.status, milestones: milestones.map((m) => ({ id: m.id, title: m.title, dueDate: m.due_date, done: m.done })), updates, repoUrl: p.repo_url, siteUrl: p.site_url, goalTitle: p.goal_title });
    }
    return { state: "ready", data: data.map((p) => ({ id: p.id, name: p.name, description: p.description, status: p.status, progress: p.progress, repoUrl: p.repoUrl, siteUrl: p.siteUrl, goalTitle: p.goalTitle, milestones: p.milestones, updates: p.updates })) };
  } catch (error) {
    return failure(error);
  }
}

// ---------------------------------------------------------------------------
// Personalities, niches, hobbies, protocols
// ---------------------------------------------------------------------------

export type PersonalityRow = {
  id: string; name: string; archetype: string | null; whenToUse: string | null;
  principles: string[]; active: boolean;
};

export async function getPersonalities(): Promise<DailyResult<{ personalities: PersonalityRow[]; activeId: string | null }>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<Array<{ id: string; name: string; archetype: string | null; when_to_use: string | null; principles: string[]; active: boolean }>>`
      select id::text as id, name, archetype, when_to_use, principles, active
      from personalities order by active desc, name
    `;
    const setting = await client<Array<{ active_personality_id: string | null }>>`
      select active_personality_id::text as active_personality_id from app_settings where id = true
    `;
    return {
      state: "ready",
      data: {
        personalities: rows.map((r) => ({ id: r.id, name: r.name, archetype: r.archetype, whenToUse: r.when_to_use, principles: r.principles ?? [], active: r.active })),
        activeId: setting[0]?.active_personality_id ?? null,
      },
    };
  } catch (error) {
    return failure(error);
  }
}

export type NicheRow = { id: string; name: string; description: string | null; why: string | null; status: string };
export type HobbyRow = { id: string; name: string; category: string | null; cadence: string | null; notes: string | null; active: boolean };

export async function getNichesHobbies(): Promise<DailyResult<{ niches: NicheRow[]; hobbies: HobbyRow[] }>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const niches = await client<Array<{ id: string; name: string; description: string | null; why: string | null; status: string }>>`
      select id::text as id, name, description, why, status from niches order by created_at desc
    `;
    const hobbies = await client<Array<{ id: string; name: string; category: string | null; cadence: string | null; notes: string | null; active: boolean }>>`
      select id::text as id, name, category, cadence, notes, active from hobbies order by active desc, name
    `;
    return { state: "ready", data: { niches, hobbies } };
  } catch (error) {
    return failure(error);
  }
}

export type ProtocolRow = { id: string; name: string; category: string; summary: string | null; cue: string | null; doneToday: boolean };

export async function getProtocols(date: string): Promise<DailyResult<ProtocolRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<Array<{ id: string; name: string; category: string; summary: string | null; cue: string | null; done: boolean }>>`
      select p.id::text as id, p.name, p.category, p.summary, p.cue,
             exists(select 1 from protocol_logs l where l.protocol_id = p.id and l.date = ${date}::date and l.done) as done
      from protocols p where p.active order by p.sort_order, p.name
    `;
    return { state: "ready", data: rows.map((r) => ({ id: r.id, name: r.name, category: r.category, summary: r.summary, cue: r.cue, doneToday: r.done })) };
  } catch (error) {
    return failure(error);
  }
}

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------

export type ReviewRow = {
  id: string; kind: string; periodStart: string; periodEnd: string;
  summary: string | null; wins: string | null; lessons: string | null; adjustments: string | null;
  scores: Record<string, number>;
};

export type ReviewCompare = { thisAvg: number | null; prevAvg: number | null; delta: number | null };

export async function getReviews(): Promise<DailyResult<ReviewRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<Array<{ id: string; kind: string; period_start: string; period_end: string; summary: string | null; wins: string | null; lessons: string | null; adjustments: string | null; scores: Record<string, number> }>>`
      select id::text as id, kind::text as kind, period_start::text as period_start, period_end::text as period_end,
             summary, wins, lessons, adjustments, scores
      from reviews order by period_end desc limit 12
    `;
    return {
      state: "ready",
      data: rows.map((r) => ({
        id: r.id, kind: r.kind, periodStart: r.period_start, periodEnd: r.period_end,
        summary: r.summary, wins: r.wins, lessons: r.lessons, adjustments: r.adjustments, scores: r.scores ?? {},
      })),
    };
  } catch (error) {
    return failure(error);
  }
}

/** Rata-rata skor keseimbangan 7 hari terakhir vs 7 hari sebelumnya, dari snapshot. */
export async function getReviewCompare(date: string): Promise<DailyResult<ReviewCompare>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<Array<{ this_avg: number | null; prev_avg: number | null }>>`
      select
        (select round(avg(balance_score)::numeric, 1) from daily_snapshots
          where date > ${date}::date - 7 and date <= ${date}::date and balance_score is not null) as this_avg,
        (select round(avg(balance_score)::numeric, 1) from daily_snapshots
          where date > ${date}::date - 14 and date <= ${date}::date - 7 and balance_score is not null) as prev_avg
    `;
    const thisAvg = rows[0]?.this_avg == null ? null : Number(rows[0].this_avg);
    const prevAvg = rows[0]?.prev_avg == null ? null : Number(rows[0].prev_avg);
    return { state: "ready", data: { thisAvg, prevAvg, delta: thisAvg != null && prevAvg != null ? Math.round((thisAvg - prevAvg) * 10) / 10 : null } };
  } catch (error) {
    return failure(error);
  }
}

// ---------------------------------------------------------------------------
// Finance
// ---------------------------------------------------------------------------

export type AccountRow = { id: string; name: string; kind: string; currency: string; balance: number };
export type CategoryRow = { id: string; name: string; kind: string };
export type TxRow = { id: string; amount: number; kind: string; date: string; note: string | null; account: string; category: string | null };
export type BudgetRow = { categoryId: string; category: string; month: string; amount: number; spent: number };
export type RecurringRow = { id: string; kind: string; amount: number; note: string | null; rrule: string; nextRunAt: string; account: string; active: boolean };

export async function getFinance(month: string): Promise<DailyResult<{
  accounts: AccountRow[]; categories: CategoryRow[]; transactions: TxRow[];
  budgets: BudgetRow[]; recurring: RecurringRow[]; monthly: Array<{ month: string; income: number; expense: number }>;
}>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const accounts = await client<Array<{ id: string; name: string; kind: string; currency: string; balance: number }>>`
      select a.id::text as id, a.name, a.kind, a.currency,
             (a.opening_balance
               + coalesce((select sum(amount) from transactions t where t.account_id = a.id and t.kind = 'income'), 0)
               - coalesce((select sum(amount) from transactions t where t.account_id = a.id and t.kind = 'expense'), 0)
               - coalesce((select sum(amount) from transactions t where t.account_id = a.id and t.kind = 'transfer'), 0)
               + coalesce((select sum(amount) from transactions t where t.transfer_account_id = a.id and t.kind = 'transfer'), 0)
             ) as balance
      from accounts a where not a.archived
      order by a.sort_order, a.name
    `;
    const categories = await client<Array<{ id: string; name: string; kind: string }>>`
      select id::text as id, name, kind from categories where not archived order by kind, name
    `;
    const transactions = await client<Array<{ id: string; amount: number; kind: string; date: string; note: string | null; account: string; category: string | null }>>`
      select t.id::text as id, t.amount, t.kind::text as kind, t.date::text as date, t.note,
             a.name as account, c.name as category
      from transactions t
      join accounts a on a.id = t.account_id
      left join categories c on c.id = t.category_id
      order by t.date desc, t.created_at desc
      limit 40
    `;
    const budgets = await client<Array<{ category_id: string; category: string; month: string; amount: number; spent: number }>>`
      select b.category_id::text as category_id, c.name as category, b.month::text as month, b.amount,
             coalesce((select sum(t.amount) from transactions t
                        where t.category_id = b.category_id and t.kind = 'expense'
                          and t.date >= b.month and t.date < b.month + interval '1 month'), 0) as spent
      from budgets b join categories c on c.id = b.category_id
      where b.month = ${month}::date
      order by c.name
    `;
    const recurring = await client<Array<{ id: string; kind: string; amount: number; note: string | null; rrule: string; next_run_at: string; account: string; active: boolean }>>`
      select r.id::text as id, r.kind::text as kind, r.amount, r.note, r.rrule,
             r.next_run_at::text as next_run_at, a.name as account, r.active
      from recurring_transactions r join accounts a on a.id = r.account_id
      order by r.next_run_at
      limit 20
    `;
    const monthly = await client<Array<{ month: string; income: number; expense: number }>>`
      select to_char(d, 'YYYY-MM') as month,
             coalesce((select sum(amount) from transactions t where t.kind = 'income' and t.date >= d and t.date < d + interval '1 month'), 0) as income,
             coalesce((select sum(amount) from transactions t where t.kind = 'expense' and t.date >= d and t.date < d + interval '1 month'), 0) as expense
      from generate_series(date_trunc('month', ${month}::date) - interval '5 months', date_trunc('month', ${month}::date), interval '1 month') as d
      order by d
    `;
    return {
      state: "ready",
      data: {
        accounts: accounts.map((a) => ({ ...a, balance: Number(a.balance) })),
        categories,
        transactions: transactions.map((t) => ({ ...t, amount: Number(t.amount) })),
        budgets: budgets.map((b) => ({ categoryId: b.category_id, category: b.category, month: b.month, amount: Number(b.amount), spent: Number(b.spent) })),
        recurring: recurring.map((r) => ({ id: r.id, kind: r.kind, amount: Number(r.amount), note: r.note, rrule: r.rrule, nextRunAt: r.next_run_at, account: r.account, active: r.active })),
        monthly: monthly.map((m) => ({ month: m.month, income: Number(m.income), expense: Number(m.expense) })),
      },
    };
  } catch (error) {
    return failure(error);
  }
}

// ---------------------------------------------------------------------------
// Showcase
// ---------------------------------------------------------------------------

export type ShowcaseRow = {
  sites: Array<{ id: string; title: string; url: string; description: string | null; status: string; featured: boolean; tech: string[] }>;
  socials: Array<{ id: string; platform: string; label: string | null; handle: string | null; url: string }>;
  portfolio: Array<{ id: string; title: string; summary: string | null; url: string | null; tags: string[] }>;
};

export async function getShowcase(): Promise<DailyResult<ShowcaseRow>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const sites = await client<Array<{ id: string; title: string; url: string; description: string | null; status: string; featured: boolean; tech: string[] }>>`
      select id::text as id, title, url, description, status, featured, tech
      from showcase_sites order by featured desc, sort_order, created_at desc
    `;
    const socials = await client<Array<{ id: string; platform: string; label: string | null; handle: string | null; url: string }>>`
      select id::text as id, platform, label, handle, url from social_links order by sort_order, platform
    `;
    const portfolio = await client<Array<{ id: string; title: string; summary: string | null; url: string | null; tags: string[] }>>`
      select id::text as id, title, summary, url, tags from portfolio_entries order by sort_order, created_at desc
    `;
    return { state: "ready", data: { sites, socials, portfolio } };
  } catch (error) {
    return failure(error);
  }
}
