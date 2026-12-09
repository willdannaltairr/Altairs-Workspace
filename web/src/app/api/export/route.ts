import { NextResponse } from "next/server";
import { hasSession } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Tabel yang boleh diexport (allowlist — tidak ada query bebas dari klien). */
const TABLES = [
  "profiles", "habits", "habit_logs", "routines", "routine_runs",
  "life_constraints", "life_constraint_logs", "tasks", "focus_sessions",
  "journal_entries", "goals", "goal_milestones", "projects", "project_milestones", "project_updates",
  "accounts", "categories", "transactions", "budgets", "recurring_transactions",
  "notes", "folders", "tags", "note_tags", "courses", "lessons", "study_sessions", "flashcards",
  "media_items", "media_progress", "rewards", "reward_claims", "xp_events",
  "daily_snapshots", "reviews", "protocols", "protocol_logs", "niches", "hobbies",
  "showcase_sites", "social_links", "portfolio_entries", "notifications", "reminders",
] as const;

type ExportTable = (typeof TABLES)[number];

function csvEscape(value: unknown): string {
  if (value == null) return "";
  const text = typeof value === "object" ? JSON.stringify(value) : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** GET /api/export → JSON semua tabel. GET /api/export?format=csv&table=habits → CSV satu tabel. */
export async function GET(request: Request) {
  if (!(await hasSession())) return NextResponse.json({ error: "Tidak ada sesi." }, { status: 401 });
  const client = db();
  if (!client) return NextResponse.json({ error: "Database belum tersambung." }, { status: 503 });

  const params = new URL(request.url).searchParams;
  const format = params.get("format") === "csv" ? "csv" : "json";
  const tableParam = params.get("table");

  try {
    if (format === "csv") {
      const table = TABLES.find((t) => t === tableParam);
      if (!table) return NextResponse.json({ error: "Tabel tidak ada di allowlist." }, { status: 400 });
      const rows = (await client.unsafe(`select * from ${table} limit 10000`)) as Array<Record<string, unknown>>;
      const headers = rows.length > 0 ? Object.keys(rows[0]) : ["(kosong)"];
      const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => csvEscape(r[h])).join(","))].join("\n");
      return new Response(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="altair-${table}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const dump: Record<string, unknown> = { exportedAt: new Date().toISOString(), tables: {} };
    const tablesDump = dump.tables as Record<string, unknown>;
    for (const table of TABLES as readonly ExportTable[]) {
      tablesDump[table] = await client.unsafe(`select * from ${table} limit 10000`);
    }
    return NextResponse.json(dump, {
      headers: {
        "Content-Disposition": `attachment; filename="altair-export.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Export gagal." },
      { status: 502 },
    );
  }
}
