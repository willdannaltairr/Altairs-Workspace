import { getTranslations } from "next-intl/server";
import { listNotes, listFolders, listAllTags, listInbox } from "@/lib/notes";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { NotesList } from "@/components/notes/notes-list";

export const metadata = { title: "Catatan" };
export const dynamic = "force-dynamic";

export default async function NotesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; folder?: string; tag?: string; capture?: string }>;
}) {
  const nav = await getTranslations("nav");
  const setupT = await getTranslations("setup");
  const params = await searchParams;
  const q = params.q ?? "";
  const folderId = params.folder && params.folder.length > 0 ? params.folder : null;
  const tag = params.tag && params.tag.length > 0 ? params.tag : null;

  const [notesRes, foldersRes, tagsRes, inboxRes] = await Promise.all([
    listNotes({ q, folderId, tag }),
    listFolders(),
    listAllTags(),
    listInbox(),
  ]);

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Study OS</p>
          <h1 className="daily-title">{nav("notes")}</h1>
        </div>
        <style>{`
          .daily-head { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
          .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); }
        `}</style>
      </header>

      {notesRes.state !== "ready" ? (
        <SetupChecklist reason={notesRes.state === "unconfigured" ? setupT("unconfigured") : notesRes.message} />
      ) : (
        <NotesList
          notes={notesRes.data}
          folders={foldersRes.state === "ready" ? foldersRes.data : []}
          allTags={tagsRes.state === "ready" ? tagsRes.data : []}
          inbox={inboxRes.state === "ready" ? inboxRes.data : []}
          query={q}
          folderId={folderId}
          tag={tag}
          captureMode={params.capture === "1"}
        />
      )}
    </>
  );
}
