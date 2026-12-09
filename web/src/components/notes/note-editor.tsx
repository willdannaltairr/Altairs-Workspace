"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableCell } from "@tiptap/extension-table-cell";
import { TaskList } from "@tiptap/extension-task-list";
import { TaskItem } from "@tiptap/extension-task-item";
import { useTranslations } from "next-intl";
import {
  Bold, Code, Code2, Heading1, Heading2, Heading3, ImagePlus, Italic,
  Link2, List, ListChecks, ListOrdered, Mic, Minus, Pilcrow, Quote, Strikethrough, Table2,
} from "lucide-react";
import { saveNoteAction, setNoteTagsAction, setNoteFolderAction, togglePinAction, recordAttachmentAction } from "@/lib/notes-actions";
import { DictationButton } from "@/components/notes/dictation-button";
import type { FolderRow } from "@/lib/notes";

type SlashState = { from: number; to: number; query: string } | null;
type WikiState = { from: number; to: number; query: string } | null;

const SLASH_COMMANDS = [
  { id: "h1", label: "Heading 1", hint: "#", keywords: "heading title judul h1" },
  { id: "h2", label: "Heading 2", hint: "##", keywords: "heading h2" },
  { id: "h3", label: "Heading 3", hint: "###", keywords: "heading h3" },
  { id: "bullet", label: "Bullet list", hint: "•", keywords: "list bullet poin" },
  { id: "numbered", label: "Numbered list", hint: "1.", keywords: "list numbered nomor urut" },
  { id: "task", label: "Checklist", hint: "☑", keywords: "task checklist todo tugas" },
  { id: "quote", label: "Quote", hint: "❝", keywords: "quote kutipan blockquote" },
  { id: "code", label: "Code block", hint: "</>", keywords: "code blok kode" },
  { id: "table", label: "Table", hint: "▦", keywords: "table tabel grid" },
  { id: "hr", label: "Divider", hint: "—", keywords: "divider garis hr" },
  { id: "text", label: "Text", hint: "T", keywords: "text paragraf biasa" },
] as const;

function applySlashCommand(editor: Editor, id: string) {
  const chain = editor.chain().focus();
  switch (id) {
    case "h1": chain.toggleHeading({ level: 1 }).run(); break;
    case "h2": chain.toggleHeading({ level: 2 }).run(); break;
    case "h3": chain.toggleHeading({ level: 3 }).run(); break;
    case "bullet": chain.toggleBulletList().run(); break;
    case "numbered": chain.toggleOrderedList().run(); break;
    case "task": chain.toggleTaskList().run(); break;
    case "quote": chain.toggleBlockquote().run(); break;
    case "code": chain.toggleCodeBlock().run(); break;
    case "table": editor.commands.insertTable({ rows: 3, cols: 3, withHeaderRow: true }); break;
    case "hr": chain.setHorizontalRule().run(); break;
    default: chain.clearNodes().run(); break;
  }
}

export function NoteEditor({
  noteId,
  initialTitle,
  initialContent,
  initialTags,
  folderId,
  folders,
  pinned,
  allTitles,
}: {
  noteId: string;
  initialTitle: string;
  initialContent: unknown;
  initialTags: string[];
  folderId: string | null;
  folders: FolderRow[];
  pinned: boolean;
  allTitles: Array<{ id: string; title: string }>;
}) {
  const t = useTranslations("notes");
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const titleRef = useRef(initialTitle);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [savedAt, setSavedAt] = useState("");
  const [slash, setSlash] = useState<SlashState>(null);
  const [wiki, setWiki] = useState<WikiState>(null);
  const [tagsInput, setTagsInput] = useState(initialTags.join(", "));
  const [pendingMeta, startMetaTransition] = useTransition();
  const saveTimer = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false, HTMLAttributes: { rel: "noopener", target: "_blank" } },
      }),
      Image.configure({ inline: false }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: (initialContent && typeof initialContent === "object" ? initialContent : undefined) as never,
    onUpdate({ editor: ed }) {
      setStatus("saving");
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => {
        void autosave(ed);
      }, 900);
      detectMenus(ed);
    },
    editorProps: {
      attributes: { class: "tiptap", "aria-label": t("editorLabel") },
    },
  });

  async function autosave(ed: Editor) {
    const form = new FormData();
    form.set("id", noteId);
    form.set("title", titleRef.current || "Tanpa judul");
    form.set("contentJson", JSON.stringify(ed.getJSON()));
    form.set("contentHtml", ed.getHTML());
    const result = await saveNoteAction(form);
    if (result.status === "ok") {
      setStatus("saved");
      setSavedAt(new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date()));
    } else {
      setStatus("error");
    }
  }

  function detectMenus(ed: Editor) {
    const { from } = ed.state.selection;
    const $from = ed.state.selection.$from;
    if ($from.parent.type.name !== "paragraph" && $from.parent.type.name !== "heading") {
      setSlash(null);
      setWiki(null);
      return;
    }
    const before = $from.parent.textBetween(0, $from.parentOffset, "\n");
    const wikiMatch = before.match(/\[\[([^\]\n]*)$/);
    if (wikiMatch) {
      const len = wikiMatch[0].length;
      setWiki({ from: from - len, to: from, query: wikiMatch[1] });
      setSlash(null);
      return;
    }
    setWiki(null);
    const slashMatch = before.match(/\/(\w*)$/);
    if (slashMatch) {
      const len = slashMatch[0].length;
      setSlash({ from: from - len, to: from, query: slashMatch[1].toLowerCase() });
    } else {
      setSlash(null);
    }
  }

  function chooseSlash(id: string) {
    if (!editor || !slash) return;
    editor.chain().focus().deleteRange({ from: slash.from, to: slash.to }).run();
    setSlash(null);
    window.setTimeout(() => applySlashCommand(editor, id), 0);
  }

  function chooseWiki(target: { id: string; title: string }) {
    if (!editor || !wiki) return;
    editor
      .chain()
      .focus()
      .deleteRange({ from: wiki.from, to: wiki.to })
      .insertContent([{ type: "text", text: target.title, marks: [{ type: "link", attrs: { href: `/notes/${target.id}` } }] }])
      .run();
    setWiki(null);
  }

  async function uploadImage(file: File) {
    const form = new FormData();
    form.set("file", file);
    try {
      const response = await fetch("/api/storage/upload", { method: "POST", body: form });
      const data = (await response.json().catch(() => null)) as { key?: string; error?: string } | null;
      if (!response.ok || !data?.key) {
        setStatus("error");
        return;
      }
      const src = `/api/storage/file?key=${encodeURIComponent(data.key)}`;
      editor?.chain().focus().setImage({ src, alt: file.name }).run();
      void recordAttachmentAction(noteId, data.key, file.type, file.size);
    } catch {
      setStatus("error");
    }
  }

  function insertLink() {
    if (!editor) return;
    const url = window.prompt("URL");
    if (url) editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }

  function runMeta(promise: Promise<unknown>) {
    startMetaTransition(async () => {
      await promise;
      router.refresh();
    });
  }

  // Bersihkan timer autosave saat komponen lepas.
  useEffect(() => {
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, []);

  const slashItems = slash ? SLASH_COMMANDS.filter((c) => `${c.label} ${c.keywords}`.toLowerCase().includes(slash.query)) : [];
  const wikiItems = wiki
    ? allTitles.filter((n) => n.title.toLowerCase().includes(wiki.query.toLowerCase())).slice(0, 8)
    : [];

  if (!editor) return <p className="muted">{t("editorLoading")}</p>;

  const btn = (label: string, active: boolean, onClick: () => void, icon: React.ReactNode) => (
    <button
      type="button"
      className={`tool-btn${active ? " tool-active" : ""}`}
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
    >
      {icon}
    </button>
  );

  return (
    <div className="note-editor">
      <div className="editor-head">
        <input
          className="editor-title"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            titleRef.current = e.target.value;
            setStatus("saving");
            if (saveTimer.current) window.clearTimeout(saveTimer.current);
            saveTimer.current = window.setTimeout(() => {
              if (editor) void autosave(editor);
            }, 900);
          }}
          aria-label={t("titleLabel")}
          maxLength={200}
        />
        <span className="editor-status" role="status" aria-live="polite">
          {status === "saving" ? t("saving") : status === "saved" ? `${t("saved")} ${savedAt}` : status === "error" ? t("saveError") : ""}
        </span>
      </div>

      <div className="editor-meta">
        <label className="meta-field">
          <span>{t("tagsLabel")}</span>
          <input
            className="field meta-input"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            onBlur={() => runMeta(setNoteTagsAction(noteId, tagsInput))}
            placeholder="a, b, c"
          />
        </label>
        <label className="meta-field">
          <span>{t("folderLabel")}</span>
          <select
            className="field meta-input"
            value={folderId ?? ""}
            disabled={pendingMeta}
            onChange={(e) => runMeta(setNoteFolderAction(noteId, e.target.value || null))}
          >
            <option value="">—</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn btn-ghost meta-pin"
          disabled={pendingMeta}
          onClick={() => runMeta(togglePinAction(noteId, !pinned))}
          aria-pressed={pinned}
        >
          {pinned ? "★" : "☆"} {pinned ? t("unpin") : t("pin")}
        </button>
      </div>

      <div className="editor-toolbar" role="toolbar" aria-label={t("toolbarLabel")}>
        {btn("H1", editor.isActive("heading", { level: 1 }), () => editor.chain().focus().toggleHeading({ level: 1 }).run(), <Heading1 size={15} />)}
        {btn("H2", editor.isActive("heading", { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run(), <Heading2 size={15} />)}
        {btn("H3", editor.isActive("heading", { level: 3 }), () => editor.chain().focus().toggleHeading({ level: 3 }).run(), <Heading3 size={15} />)}
        {btn(t("bold"), editor.isActive("bold"), () => editor.chain().focus().toggleBold().run(), <Bold size={15} />)}
        {btn(t("italic"), editor.isActive("italic"), () => editor.chain().focus().toggleItalic().run(), <Italic size={15} />)}
        {btn(t("strike"), editor.isActive("strike"), () => editor.chain().focus().toggleStrike().run(), <Strikethrough size={15} />)}
        {btn(t("inlineCode"), editor.isActive("code"), () => editor.chain().focus().toggleCode().run(), <Code size={15} />)}
        {btn(t("bulletList"), editor.isActive("bulletList"), () => editor.chain().focus().toggleBulletList().run(), <List size={15} />)}
        {btn(t("numberedList"), editor.isActive("orderedList"), () => editor.chain().focus().toggleOrderedList().run(), <ListOrdered size={15} />)}
        {btn(t("checklist"), editor.isActive("taskList"), () => editor.chain().focus().toggleTaskList().run(), <ListChecks size={15} />)}
        {btn(t("quote"), editor.isActive("blockquote"), () => editor.chain().focus().toggleBlockquote().run(), <Quote size={15} />)}
        {btn(t("codeBlock"), editor.isActive("codeBlock"), () => editor.chain().focus().toggleCodeBlock().run(), <Code2 size={15} />)}
        {btn(t("paragraph"), !editor.isActive("heading"), () => editor.chain().focus().setParagraph().run(), <Pilcrow size={15} />)}
        {btn(t("divider"), false, () => editor.chain().focus().setHorizontalRule().run(), <Minus size={15} />)}
        {btn(t("table"), editor.isActive("table"), () => editor.commands.insertTable({ rows: 3, cols: 3, withHeaderRow: true }), <Table2 size={15} />)}
        {btn(t("link"), editor.isActive("link"), insertLink, <Link2 size={15} />)}
        <button
          type="button"
          className="tool-btn"
          onClick={() => fileRef.current?.click()}
          aria-label={t("insertImage")}
          title={t("insertImage")}
        >
          <ImagePlus size={15} />
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void uploadImage(file);
            e.target.value = "";
          }}
        />
        <DictationButton
          onText={(text) => {
            editor.chain().focus().insertContent(`${text} `).run();
          }}
        />
        <span className="tool-hint muted">
          <Mic size={12} aria-hidden="true" /> / · [[ ]]
        </span>
      </div>

      <div className="editor-body">
        <EditorContent editor={editor} />
        {slash ? (
          <div className="slash-menu" role="listbox" aria-label={t("slashMenu")}>
            {slashItems.length === 0 ? (
              <p className="muted slash-empty">{t("emptyList")}</p>
            ) : (
              slashItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="option" aria-selected={false}
                  className="slash-item"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    chooseSlash(item.id);
                  }}
                >
                  <span className="slash-hint" aria-hidden="true">{item.hint}</span>
                  <span>{item.label}</span>
                </button>
              ))
            )}
          </div>
        ) : null}
        {wiki ? (
          <div className="slash-menu" role="listbox" aria-label="Wiki-link">
            {wikiItems.length === 0 ? (
              <p className="muted slash-empty">{t("wikiEmpty")}</p>
            ) : (
              wikiItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="option" aria-selected={false}
                  className="slash-item"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    chooseWiki(item);
                  }}
                >
                  <span>{item.title}</span>
                </button>
              ))
            )}
          </div>
        ) : null}
      </div>

      <style>{`
        .note-editor { display: grid; gap: var(--space-3); }
        .editor-head { display: flex; align-items: baseline; gap: var(--space-3); flex-wrap: wrap; }
        .editor-title {
          flex: 1; min-width: 200px;
          background: transparent; border: none; outline: none;
          color: var(--fg); font-family: var(--font-display);
          font-size: clamp(1.5rem, 3vw, 2.25rem); line-height: 1.15; padding: 0;
        }
        .editor-status { font-size: var(--text-xs); color: var(--muted); min-width: 120px; }
        .editor-meta { display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: end; }
        .meta-field { display: grid; gap: var(--space-1); font-size: var(--text-xs); color: var(--muted); }
        .meta-input { min-height: 38px; min-width: 160px; }
        .meta-pin { min-height: 38px; font-size: var(--text-xs); }
        .editor-toolbar {
          display: flex; flex-wrap: wrap; align-items: center; gap: 4px;
          padding: var(--space-2);
          border: 1px solid var(--border); border-radius: var(--radius-control);
          background: var(--surface-2);
          position: sticky; top: 64px; z-index: 20;
        }
        .tool-btn {
          display: grid; place-items: center; width: 36px; height: 36px;
          border-radius: 8px; border: 1px solid transparent;
          background: transparent; color: var(--muted); cursor: pointer;
        }
        .tool-btn:hover { background: var(--surface); color: var(--fg); }
        .tool-active { background: color-mix(in srgb, var(--accent) 18%, transparent); color: var(--fg); }
        .tool-hint { display: inline-flex; align-items: center; gap: 4px; font-size: var(--text-xs); margin-left: auto; }
        .editor-body { position: relative; }
        .tiptap { outline: none; min-height: 340px; font-size: var(--text-base); line-height: 1.65; padding: var(--space-2) 0; }
        .tiptap h1 { font-size: 1.9rem; margin: var(--space-5, 20px) 0 var(--space-3); }
        .tiptap h2 { font-size: 1.5rem; margin: var(--space-5, 20px) 0 var(--space-3); }
        .tiptap h3 { font-size: 1.25rem; margin: var(--space-4) 0 var(--space-2); }
        .tiptap p { margin: var(--space-2) 0; }
        .tiptap ul, .tiptap ol { padding-left: var(--space-6); margin: var(--space-2) 0; }
        .tiptap blockquote { border-left: 3px solid var(--accent); margin: var(--space-3) 0; padding-left: var(--space-4); color: var(--muted); }
        .tiptap pre { background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius-control); padding: var(--space-3); overflow-x: auto; font-size: var(--text-sm); }
        .tiptap code { background: var(--surface-2); border-radius: 4px; padding: 1px 5px; font-size: 0.9em; }
        .tiptap pre code { background: transparent; padding: 0; }
        .tiptap a { color: var(--accent); text-decoration: underline; text-underline-offset: 3px; }
        .tiptap hr { border: none; border-top: 1px solid var(--border); margin: var(--space-5, 20px) 0; }
        .tiptap img { max-width: 100%; border-radius: var(--radius-control); }
        .tiptap table { border-collapse: collapse; width: 100%; margin: var(--space-3) 0; }
        .tiptap th, .tiptap td { border: 1px solid var(--border); padding: var(--space-2); text-align: left; font-size: var(--text-sm); }
        .tiptap th { background: var(--surface-2); }
        .tiptap ul[data-type="taskList"] { list-style: none; padding-left: var(--space-1); }
        .tiptap ul[data-type="taskList"] li { display: flex; gap: var(--space-2); align-items: flex-start; }
        .tiptap ul[data-type="taskList"] li > label { margin-top: 3px; }
        .tiptap ul[data-type="taskList"] li[data-checked="true"] > div > p { text-decoration: line-through; color: var(--muted); }
        .slash-menu {
          position: absolute; top: 8px; left: 0; z-index: 30;
          min-width: 230px; max-width: 300px;
          border: 1px solid var(--border); border-radius: var(--radius-control);
          background: var(--surface); box-shadow: 0 18px 40px rgb(0 0 0 / 0.28);
          padding: var(--space-1); display: grid; gap: 1px;
        }
        .slash-item {
          display: flex; align-items: center; gap: var(--space-3);
          min-height: 36px; padding: 0 var(--space-2);
          border: none; border-radius: 6px; background: transparent;
          color: var(--fg); font-size: var(--text-sm); text-align: left; cursor: pointer;
        }
        .slash-item:hover { background: var(--surface-2); }
        .slash-hint { width: 26px; text-align: center; color: var(--accent); font-size: var(--text-xs); }
        .slash-empty { font-size: var(--text-xs); padding: var(--space-2); }
      `}</style>
    </div>
  );
}
