import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getTodayDate } from "@/lib/daily";

export const dynamic = "force-dynamic";

/**
 * Endpoint khusus widget Android (Fase 8). Tanpa sesi browser — diganti
 * token perangkat WIDGET_TOKEN di query. Balasannya sengaja kecil:
 * ringkasan hari ini untuk widget home screen.
 */
export async function GET(request: Request) {
  const expected = process.env.WIDGET_TOKEN?.trim();
  if (!expected) {
    return NextResponse.json({ error: "WIDGET_TOKEN belum diatur." }, { status: 503 });
  }
  const provided = new URL(request.url).searchParams.get("token") ?? "";
  if (provided !== expected) {
    return NextResponse.json({ error: "Token tidak valid." }, { status: 401 });
  }
  const client = db();
  if (!client) return NextResponse.json({ error: "Database belum tersambung." }, { status: 503 });

  try {
    const date = await getTodayDate();
    const summary = await client<Array<{ d: { today: { habits_done: number; habits_total: number; tasks_open: number } } }>>`
      select dashboard_summary(${date}::date) as d
    `;
    const today = summary[0]?.d?.today;
    const pending = await client<Array<{ id: string; name: string }>>`
      select h.id::text as id, h.name
      from habits h
      left join habit_logs l on l.habit_id = h.id and l.date = ${date}::date
      where h.active and coalesce(l.done, false) = false
      order by h.sort_order, h.created_at
      limit 3
    `;
    const nextTask = await client<Array<{ title: string }>>`
      select title from tasks
      where status in ('todo', 'doing') and (due_date is null or due_date <= ${date}::date)
      order by due_date asc nulls last, created_at asc
      limit 1
    `;
    return NextResponse.json(
      {
        date,
        habitsDone: today?.habits_done ?? 0,
        habitsTotal: today?.habits_total ?? 0,
        tasksOpen: today?.tasks_open ?? 0,
        nextTask: nextTask[0]?.title ?? null,
        pendingHabits: pending.map((p) => ({ id: p.id, name: p.name })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Widget gagal memuat." },
      { status: 502 },
    );
  }
}
