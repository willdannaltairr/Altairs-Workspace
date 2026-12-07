import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cached: SupabaseClient | null | undefined;

/**
 * Klien server-only. Service role tidak pernah boleh bocor ke browser.
 * Mengembalikan null bila env belum diisi (mis. saat setup awal).
 */
export function db(): SupabaseClient | null {
  if (cached !== undefined) return cached;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    cached = null;
    return cached;
  }

  cached = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-application-name": "altair-workspace" } },
  });
  return cached;
}

/** Tanggal "hari ini" menurut zona waktu profil (default Asia/Jakarta). */
export function localDate(timeZone = "Asia/Jakarta", at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(at);

  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export type DashboardData = {
  date: string;
  level: { level: number; title: string; total_xp: number; level_min_xp: number; next_min_xp: number | null } | null;
  today: {
    xp: number;
    habits_done: number;
    habits_total: number;
    tasks_done: number;
    tasks_open: number;
    focus_minutes: number;
  };
  balance: { date: string; domains: Record<string, number | null>; total: number | null };
  quote: { text: string; author: string; era: string } | null;
  tasks: Array<{ id: string; title: string; status: string; priority: string; domain: string }>;
  habits: Array<{ id: string; name: string; domain: string; done: boolean; streak: number }>;
  constraints: Array<{
    id: string;
    name: string;
    kind: string;
    limit_value: number;
    metric: string;
    met: boolean;
    hard: boolean;
  }>;
  continue_media: Array<{ id: string; type: string; title: string; percent: number | null }>;
  projects: Array<{ id: string; name: string; status: string; progress: number }>;
  cashflow: { month: string; income: number; expense: number; net: number } | null;
};

export type DashboardState =
  | { state: "unconfigured" }
  | { state: "error"; message: string }
  | { state: "ready"; data: DashboardData };

export async function getDashboard(): Promise<DashboardState> {
  const client = db();
  if (!client) return { state: "unconfigured" };

  const { data, error } = await client.rpc("dashboard_summary", {
    p_date: localDate(),
  });

  if (error) return { state: "error", message: error.message };
  return { state: "ready", data: data as DashboardData };
}
