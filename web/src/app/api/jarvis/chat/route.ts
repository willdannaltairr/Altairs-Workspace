import { NextResponse } from "next/server";
import { hasSession } from "@/lib/auth/session";
import { getAiConfig } from "@/lib/ai";
import { db } from "@/lib/db";
import { getTodayDate } from "@/lib/daily";
import { getDailyContext, getActivePersonalityDirectives, listMemories } from "@/lib/jarvis";
import { JARVIS_TOOLS, executeJarvisTool } from "@/lib/jarvis-tools";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

type ChatMessage = { role: string; content: string; tool_calls?: unknown; tool_call_id?: string; name?: string };

function sse(event: Record<string, unknown>): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

/**
 * Jarvis chat: loop tool-calling OpenAI-compatible, jawaban akhir dikirim
 * sebagai SSE (token/tool/done). Setiap perubahan data lewat tool diaudit
 * ke ai_tool_runs. Tanpa konfigurasi AI → 503 jujur sebelum stream mulai.
 */
export async function POST(request: Request) {
  if (!(await hasSession())) {
    return NextResponse.json({ error: "Tidak ada sesi." }, { status: 401 });
  }
  const config = await getAiConfig();
  if (!config) {
    return NextResponse.json(
      { error: "Jarvis belum dikonfigurasi. Isi AI_BASE_URL/AI_API_KEY atau simpan key di Settings." },
      { status: 503 },
    );
  }
  const client = db();
  if (!client) {
    return NextResponse.json({ error: "Database belum tersambung." }, { status: 503 });
  }

  let body: { conversationId?: string; message?: string };
  try {
    body = (await request.json()) as { conversationId?: string; message?: string };
  } catch {
    return NextResponse.json({ error: "Badan permintaan tidak sah." }, { status: 400 });
  }
  const userText = (body.message ?? "").trim().slice(0, 8000);
  if (!userText) return NextResponse.json({ error: "Pesan kosong." }, { status: 400 });

  const date = await getTodayDate();
  let conversationId = body.conversationId ?? null;
  if (!conversationId) {
    const rows = await client<Array<{ id: string }>>`
      insert into ai_conversations (title) values (${userText.slice(0, 80)})
      returning id::text as id
    `;
    conversationId = rows[0].id;
  }
  await client`
    insert into ai_messages (conversation_id, role, content) values (${conversationId}::uuid, 'user', ${userText})
  `;

  const [dailyContext, personality, memoriesRes, historyRows] = await Promise.all([
    getDailyContext(date),
    getActivePersonalityDirectives(),
    listMemories(),
    client<Array<{ role: string; content: string }>>`
      select role, content from ai_messages
      where conversation_id = ${conversationId}::uuid and role in ('user', 'assistant')
      order by created_at asc limit 40
    `,
  ]);
  const memoryLines = memoriesRes.state === "ready" ? memoriesRes.data.slice(0, 10).map((m) => `- (${m.kind}) ${m.content}`) : [];

  const system = [
    "Kamu Jarvis, copilot pribadi Altair di Altair's Workspace. Jawab ringkas, langsung, dan berguna. Bahasa mengikuti bahasa pengguna.",
    "Kamu punya tools untuk mengubah data asli: buat task, centang habit, catat pengeluaran, cari/buat catatan, ringkas hari, mulai fokus, dan mengingat fakta. Gunakan tool bila diminta — jangan mengaku sudah melakukan sesuatu tanpa tool.",
    dailyContext ? `\n[Konteks hari ini]\n${dailyContext}` : "",
    personality ? `\n[${personality}]` : "",
    memoryLines.length ? `\n[Memori]\n${memoryLines.join("\n")}` : "",
  ].filter(Boolean).join("\n");

  const messages: ChatMessage[] = [
    { role: "system", content: system },
    ...historyRows.map((r) => ({ role: r.role, content: r.content })),
  ];

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (event: Record<string, unknown>) => controller.enqueue(encoder.encode(sse(event)));
      try {
        let finalText = "";
        for (let round = 0; round < 4; round++) {
          const response = await fetch(`${config.baseUrl}/chat/completions`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
            body: JSON.stringify({ model: config.model, messages, tools: JARVIS_TOOLS, temperature: 0.4 }),
            signal: AbortSignal.timeout(50_000),
          });
          if (!response.ok) {
            emit({ type: "error", message: `Layanan AI menjawab ${response.status}.` });
            controller.close();
            return;
          }
          const data = (await response.json()) as {
            choices?: Array<{ message?: { content?: string | null; tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }> } }>;
          };
          const message = data.choices?.[0]?.message;
          const toolCalls = message?.tool_calls ?? [];
          if (toolCalls.length === 0) {
            finalText = message?.content ?? "";
            break;
          }
          messages.push({ role: "assistant", content: message?.content ?? "", tool_calls: toolCalls });
          for (const call of toolCalls) {
            let args: Record<string, unknown> = {};
            try {
              args = JSON.parse(call.function.arguments || "{}") as Record<string, unknown>;
            } catch {
              args = {};
            }
            const result = await executeJarvisTool(call.function.name, args, conversationId);
            emit({ type: "tool", name: call.function.name, ok: result.ok });
            messages.push({ role: "tool", content: result.result, tool_call_id: call.id, name: call.function.name });
            await client`
              insert into ai_messages (conversation_id, role, content, tool_calls)
              values (${conversationId}::uuid, 'tool', ${result.result}, ${JSON.stringify([{ name: call.function.name, args }])}::jsonb)
            `;
          }
          if (round === 3) finalText = "Sudah saya kerjakan semampunya — ada yang kurang jelas, tanyakan lagi ya.";
        }

        if (finalText) {
          await client`
            insert into ai_messages (conversation_id, role, content) values (${conversationId}::uuid, 'assistant', ${finalText})
          `;
          const words = finalText.split(/(\s+)/);
          let buffer = "";
          for (const word of words) {
            buffer += word;
            if (buffer.length >= 12 || word.includes("\n")) {
              emit({ type: "token", text: buffer });
              buffer = "";
              await new Promise((r) => setTimeout(r, 12));
            }
          }
          if (buffer) emit({ type: "token", text: buffer });
        }
        emit({ type: "done", conversationId });
      } catch (error) {
        emit({ type: "error", message: error instanceof Error ? error.message : "Jarvis gagal merespons." });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
    },
  });
}
