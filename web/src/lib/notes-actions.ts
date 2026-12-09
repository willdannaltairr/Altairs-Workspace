"use server";

import { revalidatePath } from "next/cache";
import { db } from "./db";
import { docFromText, extractWikiLinks, extractText, type DocNode } from "./note-text";
import { z } from "zod";

export type NoteActionResult =
  | { status: "ok"; id?: string }
  | { status: "error"; code: "db" | "invalid" };

const ok: NoteActionResult = { status: "ok" };
const dbError: NoteActionResult = { status: "error", code: "db" };
const invalid: NoteActionResult = { status: "error", code: "invalid" };

const uuidSchema = z.uuid();
const KINDS = ["note", "plan", "identity", "review", "study", "inbox"] as const;

function revalidateNotes(id?: string) {
  revalidatePath("/notes");
  revalidatePath("/notes/graph");
  if (id) revalidatePath(`/notes/${id}`);
}

export async function createNoteAction(formData: FormData): Promise<NoteActionResult> {
  const title = String(formData.get("title") ?? "").trim().slice(0, 200) || "Tanpa judul";
  const kindRaw = String(formData.get("kind") ?? "note");
  const kind = (KINDS as readonly string[]).includes(kindRaw) ? kindRaw : "note";
  const folderRaw = String(formData.get("folderId") ?? "").trim();
  const folderId = uuidSchema.safeParse(folderRaw).success ? folderRaw : null;
  const client = db();
  if (!client) return dbError;
  try {
    const emptyDoc = { type: "doc", content: [{ type: "paragraph", content: [] }] };
    const rows = await client<Array<{ id: string }>>`
      insert into notes (title, kind, folder_id, content_json, content_text)
      values (${title}, ${kind}::note_kind_t, ${folderId}::uuid, ${JSON.stringify(emptyDoc)}::jsonb, '')
      returning id::text as id
    `;
    revalidateNotes();
    return { status: "ok", id: rows[0].id };
  } catch {
    return dbError;
  }
}

const saveSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1).max(200),
  contentJson: z.string().min(2).max(2_000_000),
  contentHtml: z.string().max(2_000_000),
});

/** Autosave dari editor: simpan isi, snapshot versi (maks 20), bangun ulang wiki-link. */
export async function saveNoteAction(formData: FormData): Promise<NoteActionResult> {
  const parsed = saveSchema.safeParse({
    id: formData.get("id"),
    title: formData.get("title"),
    contentJson: formData.get("contentJson"),
    contentHtml: formData.get("contentHtml") ?? "",
  });
  if (!parsed.success) return invalid;
  const client = db();
  if (!client) return dbError;
  let doc: DocNode;
  try {
    doc = JSON.parse(parsed.data.contentJson) as DocNode;
  } catch {
    return invalid;
  }
  const text = extractText(doc);
  try {
    await client`
      update notes
      set title = ${parsed.data.title}, content_json = ${JSON.stringify(doc)}::jsonb,
          content_html = ${parsed.data.contentHtml}, content_text = ${text}
      where id = ${parsed.data.id}::uuid
    `;
    await client`
      insert into note_versions (note_id, content_json, content_html, content_text)
      values (${parsed.data.id}::uuid, ${JSON.stringify(doc)}::jsonb, ${parsed.data.contentHtml}, ${text})
    `;
    await client`
      delete from note_versions
      where note_id = ${parsed.data.id}::uuid and id not in (
        select id from note_versions where note_id = ${parsed.data.id}::uuid
        order by created_at desc limit 20
      )
    `;
    // Bangun ulang tautan wiki dari isi terbaru.
    const links = extractWikiLinks(doc);
    await client`delete from note_links where from_note_id = ${parsed.data.id}::uuid`;
    for (const link of links) {
      let toId = link.toNoteId;
      if (!toId) {
        const found = await client<Array<{ id: string }>>`
          select id::text as id from notes where lower(title) = lower(${link.targetTitle}) limit 1
        `;
        toId = found[0]?.id ?? null;
      }
      await client`
        insert into note_links (from_note_id, to_note_id, target_title, link_type)
        values (${parsed.data.id}::uuid, ${toId}::uuid, ${link.targetTitle.slice(0, 300)}, ${link.linkType})
        on conflict (from_note_id, target_title, link_type) do update set to_note_id = excluded.to_note_id
      `;
    }
    revalidateNotes(parsed.data.id);
    return ok;
  } catch {
    return dbError;
  }
}

/** Catat berkas B2 yang disematkan di catatan (kredensial tidak pernah ke browser). */
export async function recordAttachmentAction(
  noteId: string,
  storagePath: string,
  mime: string,
  sizeBytes: number,
): Promise<NoteActionResult> {
  if (!uuidSchema.safeParse(noteId).success || !storagePath || storagePath.length > 500) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into note_attachments (note_id, storage_path, mime, size_bytes)
      values (${noteId}::uuid, ${storagePath}, ${mime.slice(0, 100)}, ${sizeBytes})
    `;
    return ok;
  } catch {
    return dbError;
  }
}

/** Pulihkan isi catatan ke versi lama (versi lama tetap tersimpan di riwayat). */
export async function restoreVersionAction(noteId: string, versionId: string): Promise<NoteActionResult> {
  if (!uuidSchema.safeParse(noteId).success || !uuidSchema.safeParse(versionId).success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    const rows = await client<Array<{ content_json: unknown; content_html: string; content_text: string }>>`
      select content_json, content_html, content_text from note_versions
      where id = ${versionId}::uuid and note_id = ${noteId}::uuid
    `;
    const version = rows[0];
    if (!version) return invalid;
    await client`
      update notes
      set content_json = ${JSON.stringify(version.content_json)}::jsonb,
          content_html = ${version.content_html},
          content_text = ${version.content_text}
      where id = ${noteId}::uuid
    `;
    revalidateNotes(noteId);
    return ok;
  } catch {
    return dbError;
  }
}

export async function setNoteTagsAction(noteId: string, tagsCsv: string): Promise<NoteActionResult> {
  if (!uuidSchema.safeParse(noteId).success) return invalid;
  const client = db();
  if (!client) return dbError;
  const names = tagsCsv.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).slice(0, 20);
  try {
    await client`delete from note_tags where note_id = ${noteId}::uuid`;
    for (const name of names) {
      const rows = await client<Array<{ id: string }>>`
        insert into tags (name) values (${name.slice(0, 60)})
        on conflict (name) do update set name = excluded.name
        returning id::text as id
      `;
      await client`
        insert into note_tags (note_id, tag_id) values (${noteId}::uuid, ${rows[0].id}::uuid)
        on conflict do nothing
      `;
    }
    revalidateNotes(noteId);
    return ok;
  } catch {
    return dbError;
  }
}

export async function setNoteFolderAction(noteId: string, folderId: string | null): Promise<NoteActionResult> {
  if (!uuidSchema.safeParse(noteId).success) return invalid;
  if (folderId !== null && !uuidSchema.safeParse(folderId).success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`update notes set folder_id = ${folderId}::uuid where id = ${noteId}::uuid`;
    revalidateNotes(noteId);
    return ok;
  } catch {
    return dbError;
  }
}

export async function togglePinAction(noteId: string, pinned: boolean): Promise<NoteActionResult> {
  if (!uuidSchema.safeParse(noteId).success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`update notes set is_pinned = ${pinned} where id = ${noteId}::uuid`;
    revalidateNotes(noteId);
    return ok;
  } catch {
    return dbError;
  }
}

export async function archiveNoteAction(noteId: string, archived: boolean): Promise<NoteActionResult> {
  if (!uuidSchema.safeParse(noteId).success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`update notes set is_archived = ${archived} where id = ${noteId}::uuid`;
    revalidateNotes(noteId);
    return ok;
  } catch {
    return dbError;
  }
}

export async function deleteNoteAction(noteId: string): Promise<NoteActionResult> {
  if (!uuidSchema.safeParse(noteId).success) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`delete from notes where id = ${noteId}::uuid`;
    revalidateNotes();
    return ok;
  } catch {
    return dbError;
  }
}

export async function createFolderAction(formData: FormData): Promise<NoteActionResult> {
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  if (!name) return invalid;
  const parentRaw = String(formData.get("parentId") ?? "").trim();
  const parentId = uuidSchema.safeParse(parentRaw).success ? parentRaw : null;
  const client = db();
  if (!client) return dbError;
  try {
    await client`
      insert into folders (name, parent_id) values (${name}, ${parentId}::uuid)
      on conflict (parent_id, name) do nothing
    `;
    revalidateNotes();
    return ok;
  } catch {
    return dbError;
  }
}

/** Tangkap cepat -> inbox_items (belum diklasifikasi). */
export async function quickCaptureAction(text: string): Promise<NoteActionResult> {
  const content = text.trim().slice(0, 4000);
  if (!content) return invalid;
  const client = db();
  if (!client) return dbError;
  try {
    await client`insert into inbox_items (content, source) values (${content}, 'quick_capture')`;
    revalidatePath("/notes");
    return ok;
  } catch {
    return dbError;
  }
}

/** Klasifikasi satu item inbox menjadi catatan sungguhan. */
export async function classifyInboxAction(formData: FormData): Promise<NoteActionResult> {
  const inboxId = String(formData.get("inboxId") ?? "");
  if (!uuidSchema.safeParse(inboxId).success) return invalid;
  const title = String(formData.get("title") ?? "").trim().slice(0, 200) || "Tanpa judul";
  const folderRaw = String(formData.get("folderId") ?? "").trim();
  const folderId = uuidSchema.safeParse(folderRaw).success ? folderRaw : null;
  const tagsCsv = String(formData.get("tags") ?? "");
  const client = db();
  if (!client) return dbError;
  try {
    const items = await client<Array<{ content: string; processed_at: string | null }>>`
      select content, processed_at::text as processed_at from inbox_items where id = ${inboxId}::uuid
    `;
    const item = items[0];
    if (!item || item.processed_at) return invalid;
    const doc = docFromText(item.content);
    const rows = await client<Array<{ id: string }>>`
      insert into notes (title, kind, folder_id, content_json, content_text)
      values (${title}, 'note', ${folderId}::uuid, ${JSON.stringify(doc)}::jsonb, ${item.content})
      returning id::text as id
    `;
    const noteId = rows[0].id;
    await client`
      update inbox_items set note_id = ${noteId}::uuid, processed_at = now() where id = ${inboxId}::uuid
    `;
    if (tagsCsv.trim()) {
      await setNoteTagsAction(noteId, tagsCsv);
    }
    revalidateNotes(noteId);
    return { status: "ok", id: noteId };
  } catch {
    return dbError;
  }
}
