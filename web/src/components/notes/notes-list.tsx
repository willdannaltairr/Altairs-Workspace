"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight, Inbox, FolderPlus, Pin, Plus, Search } from "lucide-react";
import { createNoteAction, createFolderAction, classifyInboxAction } from "@/lib/notes-actions";
import { DictationButton } from "@/components/notes/dictation-button";
import { quickCaptureAction } from "@/lib/notes-actions";
import type { NoteListRow, FolderRow, InboxRow } from "@/lib/notes";

function stripMarks(text: string): string {
  return text.replace(/\*\*/g, "");
}

export function NotesList({
  notes,
  folders,
  allTags,
  inbox,
  query,
  folderId,
  tag,
  captureMode,
}: {
  notes: NoteListRow[];
  folders: FolderRow[];
  allTags: string[];
  inbox: InboxRow[];
  query: string;
  folderId: string | null;
  tag: string | null;
  captureMode: boolean;
}) {
  const t = useTranslations("notes");
  const nav = useTranslations("nav");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [captureText, setCaptureText] = useState("");
  const pendingInbox = inbox.filter((i) => !i.noteId);

  function run(promise: Promise<{ status: string; id?: string; code?: string }>, after?: (id?: string) => void) {
    startTransition(async () => {
      const result = await promise;
      if (result.status === "error") {
        setError(result.code === "db" ? t("dbErrorMsg") : t("invalidMsg"));
        return;
      }
      setError(null);
      after?.(result.id);
      router.refresh();
    });
  }

  return (
    <div className="notes-list-wrap">
      <form className="notes-search" action="/notes" method="get" role="search">
        <Search size={16} aria-hidden="true" className="muted" />
        <input name="q" className="field notes-search-input" defaultValue={query} placeholder={t("searchPlaceholder")} aria-label={t("searchPlaceholder")} />
        {folderId ? <input type="hidden" name="folder" value={folderId} /> : null}
        {tag ? <input type="hidden" name="tag" value={tag} /> : null}
        <button type="submit" className="btn btn-ghost notes-search-btn">{t("search")}</button>
        <span className="notes-search-hint muted">{t("searchHint")}</span>
      </form>

      <div className="notes-chips" aria-label={t("folderLabel")}>
        <Link href="/notes" className={`chip${!folderId ? " chip-active" : ""}`}>{t("allFolders")}</Link>
        {folders.map((f) => (
          <Link key={f.id} href={`/notes?folder=${f.id}`} className={`chip${folderId === f.id ? " chip-active" : ""}`}>{f.name}</Link>
        ))}
        <Link href="/notes/graph" className="chip chip-graph">{t("graphTitle")} →</Link>
      </div>

      {allTags.length > 0 ? (
        <div className="notes-chips" aria-label={t("tagsLabel")}>
          {allTags.map((name) => (
            <Link key={name} href={`/notes?tag=${encodeURIComponent(name)}`} className={`chip${tag === name ? " chip-active" : ""}`}>#{name}</Link>
          ))}
        </div>
      ) : null}

      {captureMode || pendingInbox.length > 0 ? (
        <section className="inbox-box" aria-label={t("inboxTitle")}>
          <h2 className="inbox-title">
            <Inbox size={16} aria-hidden="true" /> {t("inboxTitle")}
          </h2>
          <form
            className="capture-row"
            onSubmit={(e) => {
              e.preventDefault();
              run(quickCaptureAction(captureText), () => setCaptureText(""));
            }}
          >
            <textarea
              className="field capture-textarea"
              value={captureText}
              onChange={(e) => setCaptureText(e.target.value)}
              rows={2}
              placeholder={t("quickCapturePlaceholder")}
              aria-label={t("quickCapturePlaceholder")}
            />
            <DictationButton onText={(spoken) => setCaptureText((prev) => (prev ? `${prev} ${spoken}` : spoken))} />
            <button type="submit" className="btn btn-primary" disabled={pending || !captureText.trim()}>
              {t("toInbox")}
            </button>
          </form>

          {pendingInbox.length === 0 ? (
            <p className="muted inbox-empty">{t("inboxEmpty")}</p>
          ) : (
            <ul className="inbox-items">
              {pendingInbox.map((item) => (
                <li key={item.id} className="inbox-item">
                  <p className="inbox-content">{item.content}</p>
                  <form
                    className="classify-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      run(classifyInboxAction(new FormData(e.currentTarget)), (id) => {
                        if (id) router.push(`/notes/${id}`);
                      });
                    }}
                  >
                    <input type="hidden" name="inboxId" value={item.id} />
                    <input
                      name="title"
                      className="field classify-input"
                      defaultValue={item.content.split("\n")[0].slice(0, 80)}
                      aria-label={t("titleLabel")}
                      maxLength={200}
                    />
                    <select name="folderId" className="field classify-select" defaultValue="" aria-label={t("folderLabel")}>
                      <option value="">—</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))}
                    </select>
                    <input name="tags" className="field classify-input" placeholder={t("tagsLabel")} aria-label={t("tagsLabel")} />
                    <button type="submit" className="btn btn-ghost classify-btn" disabled={pending}>
                      {t("classify")}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <div className="notes-columns">
        <section className="notes-results" aria-label={nav("notes")}>
          {notes.length === 0 ? (
            <p className="muted notes-empty">{t("emptyList")}</p>
          ) : (
            <ul className="note-rows">
              {notes.map((note) => (
                <li key={note.id} className="note-row">
                  <Link href={`/notes/${note.id}`} className="note-row-main">
                    <span className="note-row-title">
                      {note.pinned ? <Pin size={13} aria-hidden="true" className="note-pin" /> : null}
                      {note.title}
                    </span>
                    <span className="muted note-row-sub">
                      {note.snippet ? stripMarks(note.snippet) : note.excerpt}
                    </span>
                    <span className="note-row-meta muted">
                      {note.folder ? `${note.folder} · ` : ""}
                      {note.tags.map((name) => `#${name}`).join(" ")}
                    </span>
                  </Link>
                  <ArrowRight size={15} aria-hidden="true" className="muted note-arrow" />
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="notes-create">
          <form
            className="create-box"
            onSubmit={(e) => {
              e.preventDefault();
              run(createNoteAction(new FormData(e.currentTarget)), (id) => {
                if (id) router.push(`/notes/${id}`);
              });
            }}
          >
            <h3 className="create-title">
              <Plus size={15} aria-hidden="true" /> {t("newNote")}
            </h3>
            <input name="title" className="field" placeholder={t("titleLabel")} aria-label={t("titleLabel")} maxLength={200} />
            <select name="folderId" className="field" defaultValue="" aria-label={t("folderLabel")}>
              <option value="">—</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
            <button type="submit" className="btn btn-primary create-btn" disabled={pending}>{t("create")}</button>
          </form>

          <form
            className="create-box"
            onSubmit={(e) => {
              e.preventDefault();
              run(createFolderAction(new FormData(e.currentTarget)), () => e.currentTarget.reset());
            }}
          >
            <h3 className="create-title">
              <FolderPlus size={15} aria-hidden="true" /> {t("newFolder")}
            </h3>
            <input name="name" className="field" placeholder={t("folderLabel")} aria-label={t("folderLabel")} required maxLength={120} />
            <button type="submit" className="btn btn-ghost create-btn" disabled={pending}>{t("create")}</button>
          </form>
        </aside>
      </div>

      {error ? <p className="daily-error" role="alert">{error}</p> : null}

      <style>{`
        .notes-list-wrap { display: grid; gap: var(--space-4); }
        .notes-search { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
        .notes-search-input { flex: 1; min-width: 180px; }
        .notes-search-btn { min-height: 38px; }
        .notes-search-hint { font-size: var(--text-xs); }
        .notes-chips { display: flex; flex-wrap: wrap; gap: var(--space-2); }
        .chip {
          display: inline-flex; align-items: center; min-height: 32px; padding: 0 var(--space-3);
          border: 1px solid var(--border); border-radius: 999px; background: var(--surface);
          color: var(--muted); font-size: var(--text-xs); text-decoration: none;
        }
        .chip:hover { color: var(--fg); }
        .chip-active { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 55%, var(--border)); }
        .chip-graph { color: var(--accent); }
        .inbox-box { display: grid; gap: var(--space-3); padding: var(--space-4); border: 1px dashed var(--border); border-radius: var(--radius-card); background: var(--surface); }
        .inbox-title { display: flex; align-items: center; gap: var(--space-2); font-size: 1rem; }
        .capture-row { display: grid; gap: var(--space-2); }
        .capture-textarea { padding: var(--space-3); resize: vertical; }
        .inbox-items { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); }
        .inbox-item { display: grid; gap: var(--space-2); padding: var(--space-3); border: 1px solid var(--border); border-radius: var(--radius-control); background: var(--surface-2); }
        .inbox-content { font-size: var(--text-sm); white-space: pre-wrap; margin: 0; }
        .classify-form { display: flex; flex-wrap: wrap; gap: var(--space-2); }
        .classify-input { flex: 1; min-width: 140px; min-height: 38px; }
        .classify-select { min-height: 38px; }
        .classify-btn { min-height: 38px; font-size: var(--text-xs); }
        .inbox-empty { font-size: var(--text-sm); }
        .notes-columns { display: grid; gap: var(--space-6); align-items: start; }
        .note-rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .note-row {
          display: flex; align-items: center; gap: var(--space-3);
          padding: var(--space-2) 0;
          border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
        }
        .note-row:last-child { border-bottom: none; }
        .note-row-main { display: grid; gap: 2px; flex: 1; min-width: 0; text-decoration: none; color: var(--fg); }
        .note-row-main:hover .note-row-title { color: var(--accent); }
        .note-row-title { display: flex; align-items: center; gap: var(--space-2); font-size: var(--text-sm); font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .note-pin { color: var(--accent); flex: 0 0 auto; }
        .note-row-sub { font-size: var(--text-xs); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .note-row-meta { font-size: var(--text-xs); }
        .note-arrow { flex: 0 0 auto; }
        .notes-empty { font-size: var(--text-sm); }
        .notes-create { display: grid; gap: var(--space-4); }
        .create-box { display: grid; gap: var(--space-2); padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--surface); }
        .create-title { display: flex; align-items: center; gap: var(--space-2); font-size: 0.9375rem; }
        .create-btn { justify-self: start; min-height: 38px; font-size: var(--text-xs); }
        .daily-error { font-size: var(--text-sm); color: var(--danger); }
        @media (min-width: 1024px) {
          .notes-columns { grid-template-columns: 1.7fr 1fr; }
        }
      `}</style>
    </div>
  );
}
