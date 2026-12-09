import { db } from "./db";
import { getTodayDate, DOMAINS } from "./daily";
import { docFromText } from "./note-text";

export type ToolDefinition = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

export const JARVIS_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "create_task",
      description: "Buat task baru untuk hari ini atau tanggal tertentu.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          priority: { type: "string", enum: ["low", "medium", "high", "critical"] },
          domain: { type: "string", enum: DOMAINS },
          dueDate: { type: "string", description: "YYYY-MM-DD, kosongkan untuk hari ini" },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "complete_habit",
      description: "Centang (atau batalkan centang) habit berdasarkan nama, untuk hari ini.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Nama habit (sebagian cocok)" },
          done: { type: "boolean", description: "true untuk mencentang, false untuk membatalkan" },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_expense",
      description: "Catat pengeluaran ke akun pertama yang tersedia.",
      parameters: {
        type: "object",
        properties: {
          amount: { type: "number", description: "Jumlah dalam rupiah" },
          note: { type: "string" },
        },
        required: ["amount"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_notes",
      description: "Cari catatan berdasarkan judul/isi.",
      parameters: {
        type: "object",
        properties: { query: { type: "string" } },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_note",
      description: "Buat catatan baru dengan judul dan isi teks.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          content: { type: "string" },
        },
        required: ["title", "content"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "summarize_today",
      description: "Ringkas hari ini: habit, task, fokus, XP, skor keseimbangan.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "start_focus",
      description: "Mulai sesi fokus terencana sejumlah menit (tercatat sebagai sesi fokus).",
      parameters: {
        type: "object",
        properties: { minutes: { type: "number" } },
        required: ["minutes"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "remember",
      description: "Ingat satu fakta/preferensi penting tentang pengguna untuk percakapan mendatang.",
      parameters: {
        type: "object",
        properties: {
          content: { type: "string" },
          kind: { type: "string", enum: ["fact", "preference", "pattern", "summary"] },
        },
        required: ["content"],
      },
    },
  },
];

type ToolResult = { ok: boolean; result: string };

async function auditTool(conversationId: string | null, toolName: string, args: Record<string, unknown>, result: ToolResult) {
  const client = db();
  if (!client) return;
  try {
    await client`
      insert into ai_tool_runs (conversation_id, tool_name, args, result, ok)
      values (${conversationId}::uuid, ${toolName}, ${JSON.stringify(args)}::jsonb, ${JSON.stringify({ result: result.result })}::jsonb, ${result.ok})
    `;
  } catch {
    // Audit tidak boleh menggagalkan jawaban.
  }
}

export async function executeJarvisTool(
  name: string,
  args: Record<string, unknown>,
  conversationId: string | null,
): Promise<ToolResult> {
  const result = await runTool(name, args);
  await auditTool(conversationId, name, args, result);
  return result;
}

async function runTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  const client = db();
  if (!client) return { ok: false, result: "Database belum tersambung." };
  const date = await getTodayDate();
  try {
    switch (name) {
      case "create_task": {
        const title = String(args.title ?? "").trim();
        if (!title) return { ok: false, result: "Judul task kosong." };
        const priority = ["low", "medium", "high", "critical"].includes(String(args.priority)) ? String(args.priority) : "medium";
        const domain = (DOMAINS as readonly string[]).includes(String(args.domain)) ? String(args.domain) : "craft";
        const due = typeof args.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(args.dueDate) ? args.dueDate : date;
        await client`
          insert into tasks (title, priority, domain, due_date) values (${title}, ${priority}::priority_t, ${domain}::domain_t, ${due}::date)
        `;
        return { ok: true, result: `Task "${title}" dibuat untuk ${due}.` };
      }
      case "complete_habit": {
        const habitName = String(args.name ?? "").trim();
        if (!habitName) return { ok: false, result: "Nama habit kosong." };
        const rows = await client<Array<{ id: string; name: string; done: boolean }>>`
          select h.id::text as id, h.name,
                 exists(select 1 from habit_logs l where l.habit_id = h.id and l.date = ${date}::date and l.done) as done
          from habits h
          where h.active and h.name ilike ${"%" + habitName + "%"}
          order by h.created_at limit 1
        `;
        const habit = rows[0];
        if (!habit) return { ok: false, result: `Habit "${habitName}" tidak ditemukan.` };
        const wantDone = args.done == null ? !habit.done : Boolean(args.done);
        if (wantDone !== habit.done) {
          await client`select * from toggle_habit(${habit.id}::uuid, ${date}::date)`;
        }
        return { ok: true, result: `Habit "${habit.name}" sekarang ${wantDone ? "sudah dicentang" : "belum dicentang"} untuk hari ini.` };
      }
      case "add_expense": {
        const amount = Number(args.amount);
        if (!Number.isFinite(amount) || amount <= 0) return { ok: false, result: "Jumlah tidak valid." };
        const accounts = await client<Array<{ id: string; name: string }>>`
          select id::text as id, name from accounts where not archived order by sort_order limit 1
        `;
        const account = accounts[0];
        if (!account) return { ok: false, result: "Belum ada akun keuangan. Buat akun dulu di /finance." };
        const note = String(args.note ?? "").trim().slice(0, 500) || null;
        await client`
          insert into transactions (account_id, kind, amount, date, note)
          values (${account.id}::uuid, 'expense', ${amount}, ${date}::date, ${note})
        `;
        return { ok: true, result: `Pengeluaran ${amount} dicatat di ${account.name}${note ? ` (${note})` : ""}.` };
      }
      case "search_notes": {
        const query = String(args.query ?? "").trim();
        if (!query) return { ok: false, result: "Kueri kosong." };
        const rows = await client<Array<{ title: string; snippet: string }>>`
          select title, snippet from search_notes(${query}, 5)
        `;
        if (rows.length === 0) return { ok: true, result: "Tidak ada catatan yang cocok." };
        return { ok: true, result: rows.map((r) => `- ${r.title}: ${r.snippet.replace(/\*\*/g, "").slice(0, 160)}`).join("\n") };
      }
      case "create_note": {
        const title = String(args.title ?? "").trim().slice(0, 200);
        const content = String(args.content ?? "").trim().slice(0, 10000);
        if (!title || !content) return { ok: false, result: "Judul atau isi catatan kosong." };
        const doc = docFromText(content);
        await client`
          insert into notes (title, content_json, content_text)
          values (${title}, ${JSON.stringify(doc)}::jsonb, ${content})
        `;
        return { ok: true, result: `Catatan "${title}" dibuat.` };
      }
      case "summarize_today": {
        const rows = await client<Array<{ d: Record<string, unknown> }>>`
          select dashboard_summary(${date}::date) as d
        `;
        const d = rows[0]?.d;
        if (!d) return { ok: false, result: "Ringkasan tidak tersedia." };
        const today = (d.today ?? {}) as Record<string, number>;
        const balance = (d.balance ?? {}) as { total?: number | null };
        return {
          ok: true,
          result: `Hari ini (${date}): habit ${today.habits_done ?? 0}/${today.habits_total ?? 0}, task selesai ${today.tasks_done ?? 0}, terbuka ${today.tasks_open ?? 0}, fokus ${today.focus_minutes ?? 0} menit, XP +${today.xp ?? 0}, skor keseimbangan ${balance.total ?? "—"}.`,
        };
      }
      case "start_focus": {
        const minutes = Math.min(480, Math.max(1, Math.round(Number(args.minutes) || 25)));
        await client`
          insert into focus_sessions (minutes, started_at, ended_at, note)
          values (${minutes}, now(), now() + make_interval(mins => ${minutes}), 'Jarvis')
        `;
        return { ok: true, result: `Sesi fokus ${minutes} menit dimulai dan tercatat.` };
      }
      case "remember": {
        const content = String(args.content ?? "").trim().slice(0, 1000);
        if (!content) return { ok: false, result: "Isi memori kosong." };
        const kind = ["fact", "preference", "pattern", "summary"].includes(String(args.kind)) ? String(args.kind) : "fact";
        await client`insert into ai_memories (kind, content) values (${kind}, ${content})`;
        return { ok: true, result: "Diingat." };
      }
      default:
        return { ok: false, result: `Tool ${name} tidak dikenal.` };
    }
  } catch (error) {
    return { ok: false, result: error instanceof Error ? error.message : "Tool gagal dijalankan." };
  }
}
