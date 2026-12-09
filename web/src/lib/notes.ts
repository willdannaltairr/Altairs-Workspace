import { db } from "./db";
import type { DailyResult } from "./daily-types";

export type NoteListRow = {
  id: string;
  title: string;
  kind: string;
  folder: string | null;
  folderId: string | null;
  pinned: boolean;
  excerpt: string;
  updatedAt: string;
  tags: string[];
  snippet?: string;
};

export type NoteDetail = {
  id: string;
  title: string;
  kind: string;
  folderId: string | null;
  contentJson: unknown;
  contentHtml: string;
  contentText: string;
  pinned: boolean;
  archived: boolean;
  tags: string[];
  createdAt: string;
  updatedAt: string;
};

export type FolderRow = { id: string; name: string; parentId: string | null };
export type BacklinkRow = { id: string; title: string; linkType: string };
export type VersionRow = { id: string; createdAt: string; excerpt: string };
export type InboxRow = { id: string; content: string; source: string; createdAt: string; noteId: string | null };

function failure<T>(error: unknown): DailyResult<T> {
  return { state: "error", message: error instanceof Error ? error.message : String(error) };
}

export async function listNotes(opts: { q?: string; folderId?: string | null; tag?: string | null } = {}): Promise<DailyResult<NoteListRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const q = opts.q?.trim() ?? "";
    if (q) {
      const rows = await client<Array<{ id: string; title: string; snippet: string }>>`
        select id::text as id, title, snippet from search_notes(${q}, 50)
      `;
      const details = new Map<string, { kind: string; folder: string | null; folderId: string | null; pinned: boolean; updatedAt: string; tags: string[] }>();
      if (rows.length > 0) {
        const ids = rows.map((r) => r.id);
        const extra = await client<Array<{ id: string; kind: string; folder: string | null; folder_id: string | null; is_pinned: boolean; updated_at: string; tags: string[] }>>`
          select n.id::text as id, n.kind::text as kind, f.name as folder, n.folder_id::text as folder_id,
                 n.is_pinned, n.updated_at::text as updated_at,
                 coalesce((select array_agg(t.name order by t.name) from note_tags nt join tags t on t.id = nt.tag_id where nt.note_id = n.id), '{}') as tags
          from notes n left join folders f on f.id = n.folder_id
          where n.id = any(${ids}::uuid[])
        `;
        for (const row of extra) {
          details.set(row.id, { kind: row.kind, folder: row.folder, folderId: row.folder_id, pinned: row.is_pinned, updatedAt: row.updated_at, tags: row.tags ?? [] });
        }
      }
      return {
        state: "ready",
        data: rows.map((r) => ({
          id: r.id,
          title: r.title,
          kind: details.get(r.id)?.kind ?? "note",
          folder: details.get(r.id)?.folder ?? null,
          folderId: details.get(r.id)?.folderId ?? null,
          pinned: details.get(r.id)?.pinned ?? false,
          excerpt: "",
          updatedAt: details.get(r.id)?.updatedAt ?? "",
          tags: details.get(r.id)?.tags ?? [],
          snippet: r.snippet,
        })),
      };
    }

    const rows = await client<
      Array<{
        id: string; title: string; kind: string; folder: string | null; folder_id: string | null;
        is_pinned: boolean; excerpt: string; updated_at: string; tags: string[];
      }>
    >`
      select n.id::text as id, n.title, n.kind::text as kind, f.name as folder, n.folder_id::text as folder_id,
             n.is_pinned, left(n.content_text, 180) as excerpt, n.updated_at::text as updated_at,
             coalesce((select array_agg(t.name order by t.name) from note_tags nt join tags t on t.id = nt.tag_id where nt.note_id = n.id), '{}') as tags
      from notes n
      left join folders f on f.id = n.folder_id
      where n.is_archived = false
        and (${opts.folderId ?? null}::uuid is null or n.folder_id = ${opts.folderId ?? null}::uuid)
        and (${opts.tag ?? null}::text is null or exists (
          select 1 from note_tags nt join tags t on t.id = nt.tag_id
          where nt.note_id = n.id and t.name = ${opts.tag ?? null}
        ))
      order by n.is_pinned desc, n.updated_at desc
      limit 100
    `;
    return {
      state: "ready",
      data: rows.map((r) => ({
        id: r.id, title: r.title, kind: r.kind, folder: r.folder, folderId: r.folder_id,
        pinned: r.is_pinned, excerpt: r.excerpt ?? "", updatedAt: r.updated_at, tags: r.tags ?? [],
      })),
    };
  } catch (error) {
    return failure(error);
  }
}

export async function getNote(id: string): Promise<DailyResult<NoteDetail | null>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<
      Array<{
        title: string; kind: string; folder_id: string | null; content_json: unknown;
        content_html: string; content_text: string; is_pinned: boolean; is_archived: boolean;
        created_at: string; updated_at: string; tags: string[];
      }>
    >`
      select n.title, n.kind::text as kind, n.folder_id::text as folder_id, n.content_json,
             n.content_html, n.content_text, n.is_pinned, n.is_archived,
             n.created_at::text as created_at, n.updated_at::text as updated_at,
             coalesce((select array_agg(t.name order by t.name) from note_tags nt join tags t on t.id = nt.tag_id where nt.note_id = n.id), '{}') as tags
      from notes n where n.id = ${id}::uuid
    `;
    const row = rows[0];
    if (!row) return { state: "ready", data: null };
    return {
      state: "ready",
      data: {
        id, title: row.title, kind: row.kind, folderId: row.folder_id,
        contentJson: row.content_json, contentHtml: row.content_html, contentText: row.content_text,
        pinned: row.is_pinned, archived: row.is_archived, tags: row.tags ?? [],
        createdAt: row.created_at, updatedAt: row.updated_at,
      },
    };
  } catch (error) {
    return failure(error);
  }
}

export async function listFolders(): Promise<DailyResult<FolderRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<Array<{ id: string; name: string; parent_id: string | null }>>`
      select id::text as id, name, parent_id::text as parent_id from folders order by sort_order, name
    `;
    return { state: "ready", data: rows.map((r) => ({ id: r.id, name: r.name, parentId: r.parent_id })) };
  } catch (error) {
    return failure(error);
  }
}

export async function listAllTags(): Promise<DailyResult<string[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<Array<{ name: string }>>`select name from tags order by name`;
    return { state: "ready", data: rows.map((r) => r.name) };
  } catch (error) {
    return failure(error);
  }
}

export async function getBacklinks(noteId: string, title: string): Promise<BacklinkRow[]> {
  const client = db();
  if (!client) return [];
  try {
    const rows = await client<Array<{ id: string; title: string; link_type: string }>>`
      select n.id::text as id, n.title, l.link_type
      from note_links l
      join notes n on n.id = l.from_note_id
      where l.to_note_id = ${noteId}::uuid or lower(l.target_title) = lower(${title})
      order by n.title
    `;
    return rows.map((r) => ({ id: r.id, title: r.title, linkType: r.link_type }));
  } catch {
    return [];
  }
}

export async function listVersions(noteId: string): Promise<VersionRow[]> {
  const client = db();
  if (!client) return [];
  try {
    const rows = await client<Array<{ id: string; created_at: string; excerpt: string }>>`
      select id::text as id, created_at::text as created_at, left(content_text, 120) as excerpt
      from note_versions where note_id = ${noteId}::uuid
      order by created_at desc limit 20
    `;
    return rows.map((r) => ({ id: r.id, createdAt: r.created_at, excerpt: r.excerpt ?? "" }));
  } catch {
    return [];
  }
}

export async function getVersion(noteId: string, versionId: string): Promise<{ contentJson: unknown; contentText: string } | null> {
  const client = db();
  if (!client) return null;
  try {
    const rows = await client<Array<{ content_json: unknown; content_text: string }>>`
      select content_json, content_text from note_versions
      where id = ${versionId}::uuid and note_id = ${noteId}::uuid
    `;
    const row = rows[0];
    return row ? { contentJson: row.content_json, contentText: row.content_text } : null;
  } catch {
    return null;
  }
}

export async function listInbox(): Promise<DailyResult<InboxRow[]>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const rows = await client<Array<{ id: string; content: string; source: string; created_at: string; note_id: string | null }>>`
      select id::text as id, content, source, created_at::text as created_at, note_id::text as note_id
      from inbox_items
      order by processed_at asc nulls first, created_at desc
      limit 50
    `;
    return { state: "ready", data: rows.map((r) => ({ id: r.id, content: r.content, source: r.source, createdAt: r.created_at, noteId: r.note_id })) };
  } catch (error) {
    return failure(error);
  }
}

export type GraphData = {
  nodes: Array<{ id: string; title: string; folder: string | null }>;
  edges: Array<{ source: string; target: string }>;
};

export async function getGraphData(): Promise<DailyResult<GraphData>> {
  const client = db();
  if (!client) return { state: "unconfigured" };
  try {
    const [noteRows, linkRows] = await Promise.all([
      client<Array<{ id: string; title: string; folder: string | null }>>`
        select n.id::text as id, n.title, f.name as folder
        from notes n left join folders f on f.id = n.folder_id
        where n.is_archived = false
        limit 300
      `,
      client<Array<{ from_note_id: string; to_note_id: string | null; target_title: string }>>`
        select from_note_id::text as from_note_id, to_note_id::text as to_note_id, target_title
        from note_links
      `,
    ]);
    const byTitle = new Map(noteRows.map((n) => [n.title.toLowerCase(), n.id]));
    const nodeIds = new Set(noteRows.map((n) => n.id));
    const edgeKeys = new Set<string>();
    const edges: GraphData["edges"] = [];
    for (const link of linkRows) {
      const target = link.to_note_id && nodeIds.has(link.to_note_id) ? link.to_note_id : byTitle.get(link.target_title.toLowerCase());
      if (!target || target === link.from_note_id || !nodeIds.has(link.from_note_id)) continue;
      const key = `${link.from_note_id}->${target}`;
      if (edgeKeys.has(key)) continue;
      edgeKeys.add(key);
      edges.push({ source: link.from_note_id, target });
    }
    return {
      state: "ready",
      data: {
        nodes: noteRows.map((n) => ({ id: n.id, title: n.title, folder: n.folder })),
        edges,
      },
    };
  } catch (error) {
    return failure(error);
  }
}

export async function searchNoteTitles(q: string): Promise<Array<{ id: string; title: string }>> {
  const client = db();
  if (!client) return [];
  try {
    const rows = await client<Array<{ id: string; title: string }>>`
      select id::text as id, title from notes
      where is_archived = false and title ilike ${"%" + q.trim() + "%"}
      order by title limit 8
    `;
    return rows;
  } catch {
    return [];
  }
}

/** Semua judul untuk autocomplete wiki-link di editor. */
export async function listNoteTitles(): Promise<Array<{ id: string; title: string }>> {
  const client = db();
  if (!client) return [];
  try {
    const rows = await client<Array<{ id: string; title: string }>>`
      select id::text as id, title from notes where is_archived = false order by title limit 300
    `;
    return rows;
  } catch {
    return [];
  }
}
