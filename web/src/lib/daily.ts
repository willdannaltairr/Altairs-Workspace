import { db, localDate } from "./db";
import { getProfile } from "./profile";
import type {
  CalendarDay,
  ConstraintRow,
  HabitRow,
  JournalRow,
  RewardRow,
  RoutineRow,
  TaskRow,
} from "./daily-types";

export { DOMAINS } from "./daily-types";
export type {
  CalendarDay,
  ConstraintRow,
  Domain,
  HabitRow,
  JournalRow,
  RewardRow,
  RoutineRow,
  TaskRow,
} from "./daily-types";


export async function getTodayDate(): Promise<string> {
  const profile = await getProfile();
  const timeZone = profile.state === "ready" ? profile.profile.timezone : "Asia/Jakarta";
  try {
    return localDate(timeZone);
  } catch {
    return localDate();
  }
}

export type DailyResult<T> =
  | { state: "unconfigured" }
  | { state: "error"; message: string }
  | { state: "ready"; data: T };

function failure<T>(error: unknown): DailyResult<T> {
  return { state: "error", message: error instanceof Error ? error.message : String(error) };
}

/** Apakah rutinitas jatuh pada tanggal ini (cadence + RRULE sederhana)? */
export function routineDueOn(
  routine: { cadence: string; rrule: string | null; createdAt: string },
  dateStr: string,
): boolean {
  const date = new Date(`${dateStr}T00:00:00Z`);
  const created = new Date(`${routine.createdAt}T00:00:00Z`);
  const rrule = routine.rrule ?? "";
  const params = new Map(rrule.split(";").map((part) => part.split("=").map((s) => s.trim()) as [string, string | undefined]));
  const freq = params.get("FREQ") ?? (routine.cadence === "weekly" ? "WEEKLY" : routine.cadence === "monthly" ? "MONTHLY" : "DAILY");
  const interval = Math.max(1, Number.parseInt(params.get("INTERVAL") ?? "1", 10) || 1);

  const dayAttr = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"][date.getUTCDay()];
  const byDay = params.get("BYDAY")?.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);

  if (freq === "DAILY") {
    const diffDays = Math.floor((date.getTime() - created.getTime()) / 86_400_000);
    return diffDays >= 0 && diffDays % interval === 0;
  }
  if (freq === "WEEKLY") {
    if (byDay && byDay.length > 0) return byDay.includes(dayAttr);
    const diffWeeks = Math.floor((date.getTime() - created.getTime()) / (7 * 86_400_000));
    return date.getUTCDay() === created.getUTCDay() && diffWeeks >= 0 && diffWeeks % interval === 0;
  }
  if (freq === "MONTHLY") {
    const byMonthDay = params.get("BYMONTHDAY")?.split(",").map((s) => Number.parseInt(s.trim(), 10)).filter((n) => !Number.isNaN(n));
    if (byMonthDay && byMonthDay.length > 0) return byMonthDay.includes(date.getUTCDate());
    return date.getUTCDate() === created.getUTCDate();
  }
  return routine.cadence === "daily";
}


export async function getHabits(date: string): Promise<DailyResult<HabitRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<
      Array<{
        id: string; name: string; kind: string; metric: string; target_value: number;
        unit: string | null; domain: string; done: boolean; value: number; streak: number;
      }>
    >`
      select h.id::text as id, h.name, h.kind::text as kind, h.metric::text as metric,
             h.target_value, h.unit, h.domain::text as domain,
             coalesce(l.done, false) as done, coalesce(l.value, 0) as value,
             habit_streak(h.id, ${date}::date) as streak
      from habits h
      left join habit_logs l on l.habit_id = h.id and l.date = ${date}::date
      where h.active
      order by h.sort_order, h.created_at
    `;
    return { state: "ready", data: rows.map((r) => ({ ...r, targetValue: Number(r.target_value), value: Number(r.value) })) };
  } catch (error) {
    return failure(error);
  }
}


export async function getOpenTasks(date: string): Promise<DailyResult<TaskRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<
      Array<{
        id: string; title: string; status: string; priority: string; domain: string;
        due_date: string | null; estimate_minutes: number | null; energy: number | null;
      }>
    >`
      select id::text as id, title, status::text as status, priority::text as priority,
             domain::text as domain, due_date::text as due_date, estimate_minutes, energy
      from tasks
      where status in ('todo', 'doing') and (due_date is null or due_date <= ${date}::date)
      order by due_date asc nulls last,
               case priority when 'critical' then 0 when 'high' then 1 when 'medium' then 2 else 3 end,
               created_at asc
      limit 30
    `;
    return {
      state: "ready",
      data: rows.map((r) => ({
        id: r.id, title: r.title, status: r.status, priority: r.priority, domain: r.domain,
        dueDate: r.due_date, estimateMinutes: r.estimate_minutes, energy: r.energy,
        overdue: r.due_date !== null && r.due_date < date,
      })),
    };
  } catch (error) {
    return failure(error);
  }
}


export async function getRoutines(date: string): Promise<DailyResult<RoutineRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<
      Array<{
        id: string; name: string; cadence: string; rrule: string | null; time_of_day: string | null;
        duration_minutes: number | null; items: unknown; done_today: boolean; created_at: string;
      }>
    >`
      select r.id::text as id, r.name, r.cadence::text as cadence, r.rrule,
             r.time_of_day::text as time_of_day, r.duration_minutes, r.items,
             exists(select 1 from routine_runs rr where rr.routine_id = r.id and rr.date = ${date}::date) as done_today,
             r.created_at::date::text as created_at
      from routines r
      where r.active
      order by r.time_of_day asc nulls last, r.created_at
    `;
    return {
      state: "ready",
      data: rows.map((r) => {
        const createdAt = r.created_at;
        return {
          id: r.id, name: r.name, cadence: r.cadence, rrule: r.rrule,
          timeOfDay: r.time_of_day, durationMinutes: r.duration_minutes,
          items: Array.isArray(r.items) ? (r.items as unknown[]).map(String) : [],
          doneToday: r.done_today,
          dueToday: routineDueOn({ cadence: r.cadence, rrule: r.rrule, createdAt }, date),
          createdAt,
        };
      }),
    };
  } catch (error) {
    return failure(error);
  }
}


export async function getConstraints(date: string): Promise<DailyResult<ConstraintRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<
      Array<{
        id: string; name: string; kind: string; metric: string; limit_value: number; period: string;
        hard: boolean; today_value: number | null; today_met: boolean | null;
        met_days_7: number; logged_days_7: number;
      }>
    >`
      select c.id::text as id, c.name, c.kind::text as kind, c.metric, c.limit_value,
             c.period::text as period, c.hard,
             l.value as today_value, l.met as today_met,
             (select count(*)::int from life_constraint_logs x
               where x.constraint_id = c.id and x.date > ${date}::date - 7 and x.date <= ${date}::date and x.met) as met_days_7,
             (select count(*)::int from life_constraint_logs x
               where x.constraint_id = c.id and x.date > ${date}::date - 7 and x.date <= ${date}::date) as logged_days_7
      from life_constraints c
      left join life_constraint_logs l on l.constraint_id = c.id and l.date = ${date}::date
      where c.active
      order by c.hard desc, c.created_at
    `;
    return {
      state: "ready",
      data: rows.map((r) => ({
        id: r.id, name: r.name, kind: r.kind, metric: r.metric, limitValue: Number(r.limit_value),
        period: r.period, hard: r.hard,
        todayValue: r.today_value == null ? null : Number(r.today_value),
        todayMet: r.today_met,
        metDays7: r.met_days_7, loggedDays7: r.logged_days_7,
      })),
    };
  } catch (error) {
    return failure(error);
  }
}


export async function getJournal(date: string): Promise<DailyResult<{ today: JournalRow | null; recent: JournalRow[] }>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<
      Array<{
        date: string; mood: number | null; energy: number | null; gratitude: string | null;
        win: string | null; lesson: string | null; tomorrow: string | null; free_text: string | null; scores: Record<string, number>;
      }>
    >`
      select date::text as date, mood, energy, gratitude, win, lesson, tomorrow, free_text, scores
      from journal_entries
      where date <= ${date}::date
      order by date desc
      limit 7
    `;
    const mapped: JournalRow[] = rows.map((r) => ({
      date: r.date, mood: r.mood, energy: r.energy, gratitude: r.gratitude, win: r.win,
      lesson: r.lesson, tomorrow: r.tomorrow, freeText: r.free_text, scores: r.scores ?? {},
    }));
    return { state: "ready", data: { today: mapped.find((row) => row.date === date) ?? null, recent: mapped } };
  } catch (error) {
    return failure(error);
  }
}


export async function getRewards(date: string): Promise<DailyResult<RewardRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<Array<{ id: string; name: string; description: string | null; unlock_level: number; claimed: boolean }>>`
      select r.id::text as id, r.name, r.description, r.unlock_level,
             exists(select 1 from reward_claims c where c.reward_id = r.id and c.claimed_on = ${date}::date) as claimed
      from rewards r
      where r.active
      order by r.unlock_level, r.name
    `;
    return { state: "ready", data: rows.map((r) => ({ id: r.id, name: r.name, description: r.description, unlockLevel: r.unlock_level, claimedToday: r.claimed })) };
  } catch (error) {
    return failure(error);
  }
}


export async function getCalendarRange(from: string, to: string): Promise<DailyResult<CalendarDay[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const [taskRows, eventRows, routineRows, journalRows] = await Promise.all([
      client<Array<{ id: string; title: string; priority: string; due_date: string }>>`
        select id::text as id, title, priority::text as priority, due_date::text as due_date
        from tasks
        where due_date between ${from}::date and ${to}::date and status in ('todo', 'doing')
        order by due_date
      `,
      client<Array<{ id: string; title: string; day: string }>>`
        select id::text as id, title, (start_at::date)::text as day
        from calendar_events
        where start_at::date between ${from}::date and ${to}::date
        order by start_at
      `,
      client<Array<{ id: string; name: string; cadence: string; rrule: string | null; created_at: string }>>`
        select id::text as id, name, cadence::text as cadence, rrule, created_at::date::text as created_at
        from routines where active
      `,
      client<Array<{ date: string }>>`
        select date::text as date from journal_entries where date between ${from}::date and ${to}::date
      `,
    ]);

    const days: CalendarDay[] = [];
    const cursor = new Date(`${from}T00:00:00Z`);
    const end = new Date(`${to}T00:00:00Z`);
    while (cursor <= end) {
      const dayStr = cursor.toISOString().slice(0, 10);
      days.push({
        date: dayStr,
        tasks: taskRows.filter((t) => t.due_date === dayStr).map((t) => ({ id: t.id, title: t.title, priority: t.priority })),
        events: eventRows.filter((e) => e.day === dayStr).map((e) => ({ id: e.id, title: e.title })),
        routines: routineRows
          .filter((r) => routineDueOn({ cadence: r.cadence, rrule: r.rrule, createdAt: r.created_at }, dayStr))
          .map((r) => ({ id: r.id, name: r.name })),
        hasJournal: journalRows.some((j) => j.date === dayStr),
      });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return { state: "ready", data: days };
  } catch (error) {
    return failure(error);
  }
}
