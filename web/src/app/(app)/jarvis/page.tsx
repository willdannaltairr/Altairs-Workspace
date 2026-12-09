import Link from "next/link";
import { Bot, Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { listConversations, getConversation, listMemories } from "@/lib/jarvis";
import { isAiConfigured } from "@/lib/ai";
import { Panel } from "@/components/dashboard/widgets";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { ChatPanel, MemoriesPanel } from "@/components/jarvis/chat-panel";

export const metadata = { title: "Jarvis" };
export const dynamic = "force-dynamic";

export default async function JarvisPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const t = await getTranslations("jarvis");
  const setupT = await getTranslations("setup");
  const params = await searchParams;
  const conversationId = params.c && params.c.length > 0 ? params.c : null;

  const [conversationsRes, messagesRes, memoriesRes, aiConfigured] = await Promise.all([
    listConversations(),
    conversationId ? getConversation(conversationId) : Promise.resolve({ state: "ready" as const, data: [] }),
    listMemories(),
    isAiConfigured(),
  ]);

  return (
    <>
      <header className="daily-head">
        <div>
          <p className="eyebrow">Copilot</p>
          <h1 className="daily-title">
            <Bot size={26} aria-hidden="true" className="jarvis-bot-icon" /> Jarvis
          </h1>
          <p className="muted jarvis-sub">{t("sub")}</p>
        </div>
        <Link href="/jarvis" className="btn btn-ghost jarvis-new">
          <Plus size={14} aria-hidden="true" /> {t("newChat")}
        </Link>
        <style>{`
          .daily-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--space-4); }
          .daily-title { font-size: clamp(1.75rem, 3vw, 2.5rem); margin-top: var(--space-1); display: flex; align-items: center; gap: var(--space-2); }
          .jarvis-bot-icon { color: var(--accent); }
          .jarvis-sub { font-size: var(--text-sm); max-width: 58ch; margin-top: var(--space-2); }
          .jarvis-new { min-height: 40px; font-size: var(--text-xs); }
          .jarvis-grid { display: grid; gap: var(--space-6); align-items: start; }
          .conv-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
          .conv-item { display: block; padding: var(--space-2) var(--space-3); border-radius: var(--radius-control); color: var(--fg); text-decoration: none; font-size: var(--text-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .conv-item:hover { background: var(--surface-2); }
          .conv-active { background: color-mix(in srgb, var(--accent) 14%, transparent); }
          @media (min-width: 1024px) { .jarvis-grid { grid-template-columns: 240px 1fr 280px; } }
        `}</style>
      </header>

      {conversationsRes.state !== "ready" ? (
        <SetupChecklist reason={conversationsRes.state === "unconfigured" ? setupT("unconfigured") : conversationsRes.message} />
      ) : (
        <section className="jarvis-grid">
          <Panel title={t("conversations")}>
            {conversationsRes.data.length === 0 ? (
              <p className="muted">{t("noConversations")}</p>
            ) : (
              <ul className="conv-list">
                {conversationsRes.data.map((c) => (
                  <li key={c.id}>
                    <Link href={`/jarvis?c=${c.id}`} className={`conv-item${conversationId === c.id ? " conv-active" : ""}`} aria-current={conversationId === c.id ? "true" : undefined}>
                      {c.pinned ? "★ " : ""}{c.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Jarvis">
            <ChatPanel
              conversationId={conversationId}
              initialMessages={messagesRes.state === "ready" ? messagesRes.data : []}
              aiConfigured={aiConfigured}
            />
          </Panel>

          <Panel title={t("memories")}>
            <MemoriesPanel memories={memoriesRes.state === "ready" ? memoriesRes.data : []} />
          </Panel>
        </section>
      )}
    </>
  );
}
