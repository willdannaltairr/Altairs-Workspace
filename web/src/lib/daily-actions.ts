"use server";

import { revalidatePath } from "next/cache";
import { db } from "./db";
import { getTodayDate, DOMAINS } from "./daily";
import { z } from "zod";

export type ActionResult =
  | { status: "ok" }
  | { status: "error"; code: "db" | "invalid" | "denied"; reason?: string };

const ok: ActionResult = { status: "ok" };
const dbError: ActionResult = { status: "error", code: "db" };
const invalid: ActionResult = { status: "error", code: "invalid" };

function revalidateDaily() {
  revalidatePath("/today");
  revalidatePath("/habits");
  revalidatePath("/routines");
  revalidatePath("/constraints");
  revalidatePath("/journal");
  revalidatePath("/calendar");
  revalidatePath("/");
}

const uuidSchema = z.uuid();

// ---------------------------------------------------------------------------
// Habit
// ---------------------------------------------------------------------------

export async function toggleHabitAction(habitId: string): Promise<ActionResult> {
  if (!uuidSchema.safeParse(habitId).success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    const date = await getTodayDate();
    await client`select * from toggle_habit(${habitId}::uuid, ${date}::date)`;
    revalidateDaily();
    return ok;
  } catch {
    return dbError;
  }
}

const habitValueSchema = z.object({
  habitId: z.uuid(),
  value: z.coerce.number().min(0).max(100000),
});

export async function setHabitValueAction(formData: FormData): Promise<ActionResult> {
  const parsed = habitValueSchema.safeParse({
    habitId: formData.get("habitId"),
    value: formData.get("value"),
  });
  if (!parsed.success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    const date = await getTodayDate();
    const rows = await client<Array<{ kind: string; target_value: number }>>`
      select kind::text as kind, target_value from habits where id = ${parsed.data.habitId}::uuid
    `;
    const habit = rows[0];
    if (!habit) return invalid;
    const target = Number(habit.target_value);
    const done = habit.kind === "quit" ? parsed.data.value <= target : parsed.data.value >= target;
    await client`
      insert into habit_logs (habit_id, date, value, done)
      values (${parsed.data.habitId}::uuid, ${date}::date, ${parsed.data.value}, ${done})
      on conflict (habit_id, date) do update set value = excluded.value, done = excluded.done
    `;
    if (done) {
      await client`select award_xp('habit', ${parsed.data.habitId}, 10, ${date}::date)`;
    } else {
      await client`
        delete from xp_events where source_type = 'habit' and source_id = ${parsed.data.habitId} and date = ${date}::date
      `;
    }
    revalidateDaily();
    return ok;
  } catch {
    return dbError;
  }
}

const habitCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  kind: z.enum(["build", "quit"]),
  metric: z.enum(["boolean", "count", "minutes"]),
  targetValue: z.coerce.number().min(0).max(100000),
  unit: z.string().trim().max(20).optional(),
  domain: z.enum(DOMAINS),
});

export async function createHabitAction(formData: FormData): Promise<ActionResult> {
  const parsed = habitCreateSchema.safeParse({
    name: formData.get("name"),
    kind: formData.get("kind"),
    metric: formData.get("metric"),
    targetValue: formData.get("targetValue") ?? 1,
    unit: formData.get("unit") || undefined,
    domain: formData.get("domain"),
  });
  if (!parsed.success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    const p = parsed.data;
    await client`
      insert into habits (name, kind, metric, target_value, unit, domain)
      values (${p.name}, ${p.kind}::habit_kind_t, ${p.metric}::habit_metric_t, ${p.targetValue}, ${p.unit ?? null}, ${p.domain}::domain_t)
    `;
    revalidateDaily();
    return ok;
  } catch {
    return dbError;
  }
}

// ---------------------------------------------------------------------------
// Task + fokus
// ---------------------------------------------------------------------------

const taskCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  priority: z.enum(["low", "medium", "high", "critical"]),
  domain: z.enum(DOMAINS),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  estimateMinutes: z.coerce.number().int().min(0).max(10000).optional(),
  energy: z.coerce.number().int().min(1).max(5).optional(),
});

export async function createTaskAction(formData: FormData): Promise<ActionResult> {
  const parsed = taskCreateSchema.safeParse({
    title: formData.get("title"),
    priority: formData.get("priority") ?? "medium",
    domain: formData.get("domain"),
    dueDate: (formData.get("dueDate") as string) || undefined,
    estimateMinutes: (formData.get("estimateMinutes") as string) || undefined,
    energy: (formData.get("energy") as string) || undefined,
  });
  if (!parsed.success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    const p = parsed.data;
    const date = await getTodayDate();
    await client`
      insert into tasks (title, priority, domain, due_date, estimate_minutes, energy)
      values (${p.title}, ${p.priority}::priority_t, ${p.domain}::domain_t,
              ${p.dueDate ?? date}::date, ${p.estimateMinutes ?? null}, ${p.energy ?? null})
    `;
    revalidateDaily();
    return ok;
  } catch {
    return dbError;
  }
}

export async function setTaskStatusAction(taskId: string, done: boolean): Promise<ActionResult> {
  if (!uuidSchema.safeParse(taskId).success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    const date = await getTodayDate();
    if (done) {
      await client`
        update tasks set status = 'done', completed_at = now() where id = ${taskId}::uuid
      `;
      await client`select award_xp('task', ${taskId}, 15, ${date}::date)`;
    } else {
      await client`
        update tasks set status = 'todo', completed_at = null where id = ${taskId}::uuid
      `;
      await client`
        delete from xp_events where source_type = 'task' and source_id = ${taskId} and date = ${date}::date
      `;
    }
    revalidateDaily();
    return ok;
  } catch {
    return dbError;
  }
}

export async function deleteTaskAction(taskId: string): Promise<ActionResult> {
  if (!uuidSchema.safeParse(taskId).success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`delete from tasks where id = ${taskId}::uuid`;
    revalidateDaily();
    return ok;
  } catch {
    return dbError;
  }
}

const focusSchema = z.object({
  taskId: z.uuid().optional(),
  minutes: z.coerce.number().int().min(1).max(1440),
});

export async function logFocusAction(formData: FormData): Promise<ActionResult> {
  const rawTask = formData.get("taskId") as string | null;
  const parsed = focusSchema.safeParse({
    taskId: rawTask && rawTask !== "none" ? rawTask : undefined,
    minutes: formData.get("minutes"),
  });
  if (!parsed.success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into focus_sessions (task_id, minutes, started_at, ended_at)
      values (${parsed.data.taskId ?? null}::uuid, ${parsed.data.minutes}, now() - make_interval(mins => ${parsed.data.minutes}), now())
    `;
    revalidateDaily();
    return ok;
  } catch {
    return dbError;
  }
}

// ---------------------------------------------------------------------------
// Rutinitas
// ---------------------------------------------------------------------------

export async function toggleRoutineAction(routineId: string): Promise<ActionResult> {
  if (!uuidSchema.safeParse(routineId).success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    const date = await getTodayDate();
    const rows = await client<Array<{ id: string }>>`
      select id::text as id from routine_runs where routine_id = ${routineId}::uuid and date = ${date}::date
    `;
    if (rows.length > 0) {
      await client`delete from routine_runs where routine_id = ${routineId}::uuid and date = ${date}::date`;
    } else {
      await client`insert into routine_runs (routine_id, date) values (${routineId}::uuid, ${date}::date)`;
    }
    revalidateDaily();
    return ok;
  } catch {
    return dbError;
  }
}

export async function createRoutineAction(formData: FormData): Promise<ActionResult> {
  const name = String(formData.get("name") ?? "").trim();
  const cadence = String(formData.get("cadence") ?? "daily");
  if (!name || name.length > 120 || !["daily", "weekly", "monthly"].includes(cadence)) return invalid;
  const timeOfDay = String(formData.get("timeOfDay") ?? "").trim() || null;
  const durationRaw = String(formData.get("durationMinutes") ?? "").trim();
  const duration = durationRaw ? Number.parseInt(durationRaw, 10) : null;

  const byDays = formData.getAll("byday").map(String).filter((d) => ["MO", "TU", "WE", "TH", "FR", "SA", "SU"].includes(d));
  const byMonthDay = String(formData.get("byMonthDay") ?? "").trim();
  let rrule: string | null = null;
  if (cadence === "weekly" && byDays.length > 0) rrule = `FREQ=WEEKLY;BYDAY=${byDays.join(",")}`;
  else if (cadence === "monthly" && byMonthDay) rrule = `FREQ=MONTHLY;BYMONTHDAY=${Number.parseInt(byMonthDay, 10)}`;
  else if (cadence === "daily") rrule = "FREQ=DAILY";

  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into routines (name, cadence, rrule, time_of_day, duration_minutes)
      values (${name}, ${cadence}::cadence_t, ${rrule}, ${timeOfDay}::time, ${Number.isNaN(duration) ? null : duration})
    `;
    revalidateDaily();
    return ok;
  } catch {
    return dbError;
  }
}

// ---------------------------------------------------------------------------
// Batas
// ---------------------------------------------------------------------------

const constraintLogSchema = z.object({
  constraintId: z.uuid(),
  value: z.coerce.number().min(0).max(1000000),
});

export async function logConstraintAction(formData: FormData): Promise<ActionResult> {
  const parsed = constraintLogSchema.safeParse({
    constraintId: formData.get("constraintId"),
    value: formData.get("value"),
  });
  if (!parsed.success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    const date = await getTodayDate();
    const rows = await client<Array<{ kind: string; limit_value: number }>>`
      select kind::text as kind, limit_value from life_constraints where id = ${parsed.data.constraintId}::uuid
    `;
    const row = rows[0];
    if (!row) return invalid;
    const limit = Number(row.limit_value);
    const met = row.kind === "limit" ? parsed.data.value <= limit : parsed.data.value >= limit;
    await client`
      insert into life_constraint_logs (constraint_id, date, value, met)
      values (${parsed.data.constraintId}::uuid, ${date}::date, ${parsed.data.value}, ${met})
      on conflict (constraint_id, date) do update set value = excluded.value, met = excluded.met
    `;
    revalidateDaily();
    return ok;
  } catch {
    return dbError;
  }
}

export async function createConstraintAction(formData: FormData): Promise<ActionResult> {
  const name = String(formData.get("name") ?? "").trim();
  const kind = String(formData.get("kind") ?? "limit");
  const metric = String(formData.get("metric") ?? "minutes");
  const limitValue = Number(formData.get("limitValue"));
  const domain = String(formData.get("domain") ?? "mind");
  if (
    !name || name.length > 120 ||
    !["limit", "minimum"].includes(kind) ||
    !["minutes", "hours", "pages", "count", "sessions", "boolean"].includes(metric) ||
    Number.isNaN(limitValue) || limitValue < 0 ||
    !(DOMAINS as readonly string[]).includes(domain)
  ) {
    return invalid;
  }
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into life_constraints (name, kind, metric, limit_value, period, domain, hard)
      values (${name}, ${kind}::constraint_kind_t, ${metric}, ${limitValue}, 'day', ${domain}::domain_t, true)
    `;
    revalidateDaily();
    return ok;
  } catch {
    return dbError;
  }
}

// ---------------------------------------------------------------------------
// Jurnal + reward
// ---------------------------------------------------------------------------

export async function saveJournalAction(formData: FormData): Promise<ActionResult> {
  const num = (key: string) => {
    const raw = String(formData.get(key) ?? "").trim();
    if (!raw) return null;
    const n = Number.parseInt(raw, 10);
    return Number.isNaN(n) ? null : n;
  };
  const mood = num("mood");
  const energy = num("energy");
  if ((mood !== null && (mood < 1 || mood > 5)) || (energy !== null && (energy < 1 || energy > 5))) return invalid;

  const scores: Record<string, number> = {};
  for (const domain of DOMAINS) {
    const raw = String(formData.get(`score-${domain}`) ?? "").trim();
    if (!raw) continue;
    const n = Number.parseInt(raw, 10);
    if (Number.isNaN(n) || n < 1 || n > 10) return invalid;
    scores[domain] = n;
  }

  const text = (key: string) => {
    const v = String(formData.get(key) ?? "").trim();
    return v.length > 0 ? v.slice(0, 4000) : null;
  };
  const freeText = text("freeText");

  const client = db();
  if (!client) return dbError;
  try {
    const date = await getTodayDate();
    await client`
      insert into journal_entries (date, mood, energy, gratitude, win, lesson, tomorrow, free_text, scores)
      values (${date}::date, ${mood}, ${energy}, ${text("gratitude")}, ${text("win")}, ${text("lesson")}, ${text("tomorrow")}, ${freeText}, ${JSON.stringify(scores)}::jsonb)
      on conflict (date) do update set
        mood = excluded.mood, energy = excluded.energy, gratitude = excluded.gratitude,
        win = excluded.win, lesson = excluded.lesson, tomorrow = excluded.tomorrow,
        free_text = excluded.free_text, scores = excluded.scores
    `;
    if (freeText || Object.keys(scores).length > 0) {
      await client`select award_xp('journal', ${date}, 5, ${date}::date, 'Jurnal harian')`;
    }
    revalidateDaily();
    return ok;
  } catch {
    return dbError;
  }
}

export async function claimRewardAction(rewardId: string): Promise<ActionResult> {
  if (!uuidSchema.safeParse(rewardId).success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    const rows = await client<Array<{ result: { ok: boolean; reason?: string } }>>`
      select claim_reward(${rewardId}::uuid) as result
    `;
    const result = rows[0]?.result;
    if (!result?.ok) {
      return { status: "error", code: "denied", reason: result?.reason ?? "Reward ditolak." };
    }
    revalidateDaily();
    return ok;
  } catch {
    return dbError;
  }
}
