import { NextRequest, NextResponse } from "next/server";
import { getDbPool, ensureHa2Schema } from "@/lib/db";
import { resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { AI_TAB_MODES, type AITabMode } from "@/lib/ai-tab";
import { refreshLegacyArchiveDisplayText } from "@/lib/archive-chat-style";
import { isCustomBotId } from "@/lib/home-bots";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type StoredMessage = { role: "user" | "assistant"; content: string };

function asMessages(value: unknown): StoredMessage[] {
  if (!Array.isArray(value)) return [];
  const out: StoredMessage[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const role = (item as { role?: string }).role;
    const content = (item as { content?: string }).content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") continue;
    const text = content.trim();
    if (!text || text === "正在聆听…") continue;
    out.push({ role, content: text });
  }
  return out;
}

function normalizeArchiveMessages(list: StoredMessage[]): StoredMessage[] {
  return list.map((message) =>
    message.role === "assistant"
      ? { ...message, content: refreshLegacyArchiveDisplayText(message.content) }
      : message,
  );
}

function isMode(value: string): value is AITabMode | `custom_${string}` {
  return (AI_TAB_MODES as string[]).includes(value) || isCustomBotId(value);
}

export async function GET(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
    const pool = getDbPool();
    const rows = await pool.query<{ mode: string; messages: unknown }>(
      `SELECT mode, messages FROM ha2_ai_threads WHERE user_id = $1`,
      [user.id],
    );
    const threads: Record<string, StoredMessage[]> = {};
    for (const row of rows.rows) {
      if (!isMode(row.mode)) continue;
      threads[row.mode] = asMessages(row.messages);
    }
    if (threads.archive) {
      threads.archive = normalizeArchiveMessages(threads.archive);
    }
    if (!threads.archive || threads.archive.length === 0) {
      const session = await pool.query<{ messages: unknown }>(
        `SELECT messages FROM ha2_onboarding_sessions
         WHERE user_id = $1
           AND jsonb_typeof(messages) = 'array'
           AND jsonb_array_length(messages) > 0
         ORDER BY updated_at DESC
         LIMIT 1`,
        [user.id],
      );
      const recovered = asMessages(session.rows[0]?.messages);
      if (recovered.length > 0) {
        threads.archive = normalizeArchiveMessages(recovered);
      }
    }
    return NextResponse.json({ threads });
  } catch (error) {
    console.error("[ai/history] GET", error);
    return NextResponse.json({ error: "读取对话失败" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
    const body = (await request.json().catch(() => null)) as {
      threads?: Record<string, unknown>;
    } | null;
    const threads = body?.threads;
    if (!threads || typeof threads !== "object") {
      return NextResponse.json({ error: "请求体无效" }, { status: 400 });
    }
    const pool = getDbPool();
    for (const [mode, raw] of Object.entries(threads)) {
      if (!isMode(mode)) continue;
      const messages = asMessages(raw);
      if (messages.length === 0) continue;
      await pool.query(
        `INSERT INTO ha2_ai_threads (user_id, mode, messages)
         VALUES ($1, $2, $3::jsonb)
         ON CONFLICT (user_id, mode) DO UPDATE
           SET messages = EXCLUDED.messages, updated_at = NOW()`,
        [user.id, mode, JSON.stringify(messages)],
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[ai/history] PUT", error);
    return NextResponse.json({ error: "保存对话失败" }, { status: 500 });
  }
}
