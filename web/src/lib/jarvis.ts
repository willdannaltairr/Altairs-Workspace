import { db } from "./db";
import type { DailyResult } from "./daily-types";

export type ConversationRow = { id: string; title: string; pinned: boolean; createdAt: string };
export type MessageRow = { id: string; role: string; content: string; createdAt: string };
export type MemoryRow = { id: string; kind: string; content: string; importance: number; createdAt: string };

function failure<T>(error: unknown): DailyResult<T> {
  return { state: "error", message: error instanceof Error ? error.message : String(error) };
}

export async function listConversations(): Promise<DailyResult<ConversationRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<Array<{ id: string; title: string; pinned: boolean; created_at: string }>>`
      select id::text as id, title, pinned, created_at::text as created_at
      from ai_conversations order by pinned desc, updated_at desc limit 30
    `;
    return { state: "ready", data: rows.map((r) => ({ id: r.id, title: r.title, pinned: r.pinned, createdAt: r.created_at })) };
  } catch (error) {
    return failure(error);
  }
}

export async function getConversation(id: string): Promise<DailyResult<MessageRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<Array<{ id: string; role: string; content: string; created_at: string }>>`
      select id::text as id, role, content, created_at::text as created_at
      from ai_messages where conversation_id = ${id}::uuid and role in ('user', 'assistant')
      order by created_at asc limit 200
    `;
    return { state: "ready", data: rows.map((r) => ({ id: r.id, role: r.role, content: r.content, createdAt: r.created_at })) };
  } catch (error) {
    return failure(error);
  }
}

export async function listMemories(): Promise<DailyResult<MemoryRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<Array<{ id: string; kind: string; content: string; importance: number; created_at: string }>>`
      select id::text as id, kind, content, importance, created_at::text as created_at
      from ai_memories order by importance desc, created_at desc limit 30
    `;
    return { state: "ready", data: rows.map((r) => ({ id: r.id, kind: r.kind, content: r.content, importance: r.importance, createdAt: r.created_at })) };
  } catch (error) {
    return failure(error);
  }
}

/** Konteks harian ringkas untuk system prompt (bukan seluruh database). */
export async function getDailyContext(date: string): Promise<string> {
  const client = db();
  if (!client) return "";
  try {
    const dashRows = await client<Array<{ d: Record<string, unknown> }>>`
      select dashboard_summary(${date}::date) as d
    `;
    const d = dashRows[0]?.d;
    if (!d) return "";
    const today = (d.today ?? {}) as { habits_done?: number; habits_total?: number; tasks_open?: number; focus_minutes?: number; xp?: number };
    const balance = (d.balance ?? {}) as { total?: number | null };
    const tasks = (d.tasks ?? []) as Array<{ title?: string }>;
    const habits = (d.habits ?? []) as Array<{ name?: string; done?: boolean }>;
    const level = (d.level ?? {}) as { level?: number; title?: string };
    const lines = [
      `Tanggal: ${date}`,
      `Level: ${level.level ?? 1} (${level.title ?? "Initiate"})`,
      `Habit selesai hari ini: ${today.habits_done ?? 0}/${today.habits_total ?? 0}`,
      `Task terbuka: ${today.tasks_open ?? 0}; menit fokus hari ini: ${today.focus_minutes ?? 0}; XP hari ini: ${today.xp ?? 0}`,
      `Skor keseimbangan: ${balance.total ?? "—"}/100`,
    ];
    if (tasks.length > 0) lines.push(`Task terjadwal teratas: ${tasks.slice(0, 5).map((t) => t.title).join("; ")}`);
    const pendingHabits = habits.filter((h) => !h.done).slice(0, 5).map((h) => h.name);
    if (pendingHabits.length > 0) lines.push(`Habit belum dicentang: ${pendingHabits.join("; ")}`);
    return lines.join("\n");
  } catch {
    return "";
  }
}

export async function getActivePersonalityDirectives(): Promise<string> {
  const client = db();
  if (!client) return "";
  try {
    const rows = await client<Array<{ name: string; archetype: string | null; directives: { act?: string[]; think?: string[]; do?: string[] }; principles: string[] }>>`
      select p.name, p.archetype, p.directives, p.principles
      from app_settings s join personalities p on p.id = s.active_personality_id
      where s.id = true
    `;
    const row = rows[0];
    if (!row) return "";
    const parts = [`Personality aktif: ${row.name}${row.archetype ? ` (${row.archetype})` : ""}`];
    const d = row.directives ?? {};
    if (d.act?.length) parts.push(`Act: ${d.act.join("; ")}`);
    if (d.think?.length) parts.push(`Think: ${d.think.join("; ")}`);
    if (d.do?.length) parts.push(`Do: ${d.do.join("; ")}`);
    if (row.principles?.length) parts.push(`Prinsip: ${row.principles.join("; ")}`);
    return parts.join("\n");
  } catch {
    return "";
  }
}
