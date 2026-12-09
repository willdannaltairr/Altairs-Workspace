import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, Link2 } from "lucide-react";
import { getNote, listFolders, listNoteTitles, getBacklinks, listVersions, getVersion } from "@/lib/notes";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { Panel, EmptyLine } from "@/components/dashboard/widgets";
import { NoteEditor } from "@/components/notes/note-editor";
import { NoteDetailActions, VersionList } from "@/components/notes/note-detail-actions";

export const dynamic = "force-dynamic";

export default async function NoteDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ v?: string }>;
}) {
  const t = await getTranslations("notes");
  const setupT = await getTranslations("setup");
  const { id } = await params;
  const { v } = await searchParams;

  const noteRes = await getNote(id);
  if (noteRes.state === "unconfigured" || noteRes.state === "error") {
    return (
      <>
        <Link href="/notes" className="note-back"><ArrowLeft size={15} aria-hidden="true" /> {t("backToNotes")}</Link>
        <SetupChecklist reason={noteRes.state === "unconfigured" ? setupT("unconfigured") : noteRes.message} />
        <style>{`.note-back { display: inline-flex; align-items: center; gap: 6px; font-size: var(--text-sm); color: var(--muted); text-decoration: none; } .note-back:hover { color: var(--fg); }`}</style>
      </>
    );
  }
  if (!noteRes.data) notFound();

  const note = noteRes.data;
  const [foldersRes, titles, backlinks, versions] = await Promise.all([
    listFolders(),
    listNoteTitles(),
    getBacklinks(id, note.title),
    listVersions(id),
  ]);

  let content: unknown = note.contentJson;
  if (v) {
    const version = await getVersion(id, v);
    if (version) content = version.contentJson;
  }

  return (
    <>
      <Link href="/notes" className="note-back"><ArrowLeft size={15} aria-hidden="true" /> {t("backToNotes")}</Link>

      <NoteEditor
        noteId={id}
        initialTitle={note.title}
        initialContent={content}
        initialTags={note.tags}
        folderId={note.folderId}
        folders={foldersRes.state === "ready" ? foldersRes.data : []}
        pinned={note.pinned}
        allTitles={titles}
      />

      <div className="note-detail-grid">
        <Panel title={t("backlinks")}>
          {backlinks.length === 0 ? (
            <EmptyLine>{t("noBacklinks")}</EmptyLine>
          ) : (
            <ul className="backlink-list">
              {backlinks.map((link) => (
                <li key={link.id}>
                  <Link href={`/notes/${link.id}`} className="backlink-item">
                    <Link2 size={13} aria-hidden="true" /> {link.title}
                    <span className="muted">· {link.linkType}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={t("versions")}>
          <VersionList noteId={id} versions={versions} activeVersionId={v ?? null} />
        </Panel>
      </div>

      <NoteDetailActions noteId={id} archived={note.archived} />

      <style>{`
        .note-back { display: inline-flex; align-items: center; gap: 6px; font-size: var(--text-sm); color: var(--muted); text-decoration: none; }
        .note-back:hover { color: var(--fg); }
        .note-detail-grid { display: grid; gap: var(--space-6); }
        .backlink-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .backlink-item { display: inline-flex; align-items: center; gap: 6px; font-size: var(--text-sm); color: var(--fg); text-decoration: none; padding: var(--space-1) 0; }
        .backlink-item:hover { color: var(--accent); }
        @media (min-width: 900px) { .note-detail-grid { grid-template-columns: 1fr 1fr; } }
      `}</style>
    </>
  );
}
