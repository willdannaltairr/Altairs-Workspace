import postgres, { type Sql } from "postgres";

let cached: Sql | null | undefined;

/**
 * Klien Postgres server-only.
 *
 * `DATABASE_URL` berisi connection string Supabase mode "host saja"
 * (Connect -> Session pooler, port 5432) dan wajib memuat `?sslmode=require`.
 *
 * Session pooler dipilih, bukan transaction pooler: mode transaction tidak
 * mendukung prepared statement, dan `postgres.js` melakukan pipelining yang
 * bisa menggantung atau mengembalikan baris yang salah di sana.
 *
 * `prepare: false` tetap dipakai agar aman bila string diganti ke pooler lain;
 * pool dibatasi 1 karena tiap instance serverless hanya butuh satu sambungan.
 */
export function db(): Sql | null {
  if (cached !== undefined) return cached;

  const url = process.env.DATABASE_URL;
  if (!url) {
    cached = null;
    return cached;
  }

  cached = postgres(url, {
    max: 1,
    idle_timeout: 20,
    connect_timeout: 15,
    prepare: false,
    ssl: "require",
    onnotice: () => {},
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

  try {
    // "Hari ini" mengikuti zona waktu profil bila sudah diisi; gagal membaca
    // profil (mis. seed lama) tidak boleh menggagalkan dashboard.
    let timeZone = "Asia/Jakarta";
    try {
      const zoneRows = await client<{ timezone: string }[]>`select timezone from profiles where id = true`;
      if (zoneRows[0]?.timezone) timeZone = zoneRows[0].timezone;
    } catch {
      // Pakai default di bawah.
    }
    let date: string;
    try {
      date = localDate(timeZone);
    } catch {
      date = localDate();
    }
    // Fungsi SQL yang sama dengan skema di database/; jalur panggilannya SELECT
    // biasa, bukan RPC milik vendor.
    const rows = await client<{ d: DashboardData }[]>`
      select dashboard_summary(${date}) as d
    `;
    return { state: "ready", data: rows[0].d };
  } catch (error) {
    return {
      state: "error",
      message: error instanceof Error ? error.message : String(error),
    };
  }
}
