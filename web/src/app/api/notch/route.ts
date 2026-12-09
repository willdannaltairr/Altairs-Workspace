import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Data ringkas untuk notch bar in-app: task berikutnya + media yang sedang
 * dilanjutkan. Sengaja satu query kecil per bagian — endpoint ini dipanggil
 * berkala oleh komponen klien dan tidak boleh membawa data berlebih.
 */
export async function GET() {
  const client = db();
  if (!client) {
    return NextResponse.json(
      { db: false, nextTask: null, nowPlaying: null },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const [taskRows, mediaRows] = await Promise.all([
      client<
        Array<{ id: string; title: string; priority: string; domain: string }>
      >`
        select id::text as id, title, priority::text as priority, domain::text as domain
        from tasks
        where status in ('todo', 'doing')
        order by
          due_at asc nulls last,
          due_date asc nulls last,
          case priority
            when 'critical' then 0 when 'high' then 1 when 'medium' then 2 else 3
          end,
          created_at asc
        limit 1
      `,
      client<Array<{ id: string; title: string; type: string; percent: number | null }>>`
        select m.id::text as id, m.title, m.type::text as type, p.percent
        from media_items m
        left join lateral (
          select percent from media_progress
          where media_item_id = m.id
          order by date desc, created_at desc
          limit 1
        ) p on true
        where m.status = 'in_progress'
        order by m.started_at desc nulls last, m.created_at desc
        limit 1
      `,
    ]);

    return NextResponse.json(
      { db: true, nextTask: taskRows[0] ?? null, nowPlaying: mediaRows[0] ?? null },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { db: false, nextTask: null, nowPlaying: null },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}
