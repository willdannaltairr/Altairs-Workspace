"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Archive, ArchiveRestore, History, Trash2 } from "lucide-react";
import { archiveNoteAction, deleteNoteAction, restoreVersionAction } from "@/lib/notes-actions";
import type { VersionRow } from "@/lib/notes";

export function NoteDetailActions({ noteId, archived }: { noteId: string; archived: boolean }) {
  const t = useTranslations("notes");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function run(promise: Promise<{ status: string; code?: string }>, after?: () => void) {
    startTransition(async () => {
      const result = await promise;
      if (result.status === "error") {
        setMessage(result.code === "db" ? t("dbErrorMsg") : t("invalidMsg"));
        return;
      }
      setMessage(null);
      after?.();
      router.refresh();
    });
  }

  return (
    <div className="detail-actions">
      <button
        type="button"
        className="btn btn-ghost detail-btn"
        disabled={pending}
        onClick={() => run(archiveNoteAction(noteId, !archived), () => { if (!archived) router.push("/notes"); })}
      >
        {archived ? <ArchiveRestore size={14} aria-hidden="true" /> : <Archive size={14} aria-hidden="true" />}
        {archived ? t("unarchive") : t("archive")}
      </button>
      <button
        type="button"
        className="btn btn-ghost detail-btn detail-danger"
        disabled={pending}
        onClick={() => {
          if (window.confirm(t("deleteConfirm"))) {
            run(deleteNoteAction(noteId), () => router.push("/notes"));
          }
        }}
      >
        <Trash2 size={14} aria-hidden="true" /> {t("deleteNote")}
      </button>
      {message ? <span className="daily-error" role="alert">{message}</span> : null}
      <style>{`
        .detail-actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
        .detail-btn { min-height: 38px; font-size: var(--text-xs); }
        .detail-danger { color: var(--danger); }
        .daily-error { font-size: var(--text-sm); color: var(--danger); }
      `}</style>
    </div>
  );
}

export function VersionList({ noteId, versions, activeVersionId }: { noteId: string; versions: VersionRow[]; activeVersionId: string | null }) {
  const t = useTranslations("notes");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  if (versions.length === 0) return <p className="muted version-empty">{t("noVersions")}</p>;

  return (
    <ul className="version-list">
      {versions.map((version) => (
        <li key={version.id} className="version-row">
          <Link href={`/notes/${noteId}?v=${version.id}`} className={`version-link${activeVersionId === version.id ? " version-active" : ""}`}>
            <History size={13} aria-hidden="true" />
            <span>{version.createdAt.slice(0, 16).replace("T", " ")}</span>
          </Link>
          <span className="muted version-excerpt">{version.excerpt}</span>
          <button
            type="button"
            className="btn btn-ghost version-restore"
            disabled={pending}
            onClick={() => {
              if (!window.confirm(t("restoreConfirm"))) return;
              startTransition(async () => {
                const result = await restoreVersionAction(noteId, version.id);
                if (result.status === "error") {
                  setMessage(result.code === "db" ? t("dbErrorMsg") : t("invalidMsg"));
                  return;
                }
                setMessage(null);
                router.refresh();
              });
            }}
          >
            {t("restore")}
          </button>
        </li>
      ))}
      {message ? <li className="daily-error" role="alert">{message}</li> : null}
      <style>{`
        .version-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
        .version-row {
          display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap;
          padding: var(--space-2) 0; font-size: var(--text-sm);
          border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
        }
        .version-row:last-child { border-bottom: none; }
        .version-link { display: inline-flex; align-items: center; gap: 6px; color: var(--fg); text-decoration: none; font-size: var(--text-xs); }
        .version-active { color: var(--accent); }
        .version-excerpt { font-size: var(--text-xs); flex: 1; min-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .version-restore { min-height: 32px; font-size: var(--text-xs); }
        .version-empty { font-size: var(--text-sm); }
        .daily-error { font-size: var(--text-sm); color: var(--danger); }
      `}</style>
    </ul>
  );
}
