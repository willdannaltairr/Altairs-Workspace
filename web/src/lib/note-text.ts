/**
 * Helper teks untuk dokumen TipTap (JSON). Aman dipakai di klien maupun
 * server: tidak mengimpor apa pun.
 */
export type DocNode = {
  type?: string;
  text?: string;
  content?: DocNode[];
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  attrs?: Record<string, unknown>;
};

const BLOCK_TYPES = new Set([
  "paragraph", "heading", "blockquote", "bulletList", "orderedList", "taskList",
  "listItem", "taskItem", "codeBlock", "table", "tableRow", "tableCell", "tableHeader",
]);

export function extractText(doc: DocNode | null | undefined): string {
  if (!doc) return "";
  const parts: string[] = [];
  function walk(node: DocNode) {
    if (node.type === "text") {
      parts.push(node.text ?? "");
      return;
    }
    if (node.type === "hardBreak") {
      parts.push("\n");
      return;
    }
    if (node.content) {
      for (const child of node.content) walk(child);
    }
    if (node.type && BLOCK_TYPES.has(node.type)) parts.push("\n");
  }
  walk(doc);
  return parts.join("").replace(/\n{3,}/g, "\n\n").trim();
}

export type WikiLink = { targetTitle: string; toNoteId: string | null; linkType: "wiki" | "embed" };

export function extractWikiLinks(doc: DocNode | null | undefined): WikiLink[] {
  if (!doc) return [];
  const found = new Map<string, WikiLink>();
  const UUID_RE = /\/notes\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;

  function add(targetTitle: string, toNoteId: string | null, linkType: "wiki" | "embed") {
    const title = targetTitle.trim();
    if (!title) return;
    const key = `${linkType}:${title.toLowerCase()}:${toNoteId ?? ""}`;
    if (!found.has(key)) found.set(key, { targetTitle: title, toNoteId, linkType });
  }

  function walk(node: DocNode) {
    if (node.type === "text") {
      const text = node.text ?? "";
      const embedRe = /!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g;
      const wikiRe = /(?<!\!)\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g;
      for (const m of text.matchAll(embedRe)) add(m[1], null, "embed");
      for (const m of text.matchAll(wikiRe)) add(m[1], null, "wiki");
      for (const mark of node.marks ?? []) {
        if (mark.type !== "link") continue;
        const href = typeof mark.attrs?.href === "string" ? mark.attrs.href : "";
        const match = href.match(UUID_RE);
        if (match) add(text, match[1], "wiki");
      }
      return;
    }
    if (node.content) for (const child of node.content) walk(child);
  }
  walk(doc);
  return [...found.values()];
}

/** Dokumen TipTap minimal dari satu teks polos (quick capture, klasifikasi inbox). */
export function docFromText(text: string): DocNode {
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  return {
    type: "doc",
    content: (paragraphs.length > 0 ? paragraphs : [""]).map((p) => ({
      type: "paragraph",
      content: p ? [{ type: "text", text: p }] : [],
    })),
  };
}
