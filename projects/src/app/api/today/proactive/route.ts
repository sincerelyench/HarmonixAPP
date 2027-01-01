import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema, getDbPool } from "@/lib/db";
import { resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { todayDateKey } from "@/lib/today";
import { refreshLegacyArchiveDisplayText } from "@/lib/archive-chat-style";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KINDS: Record<string, string> = {
  companion: "today",
  archive: "archive_question",
};

function resolveBotId(value: unknown): "companion" | "archive" {
  return value === "archive" ? "archive" : "companion";
}

export async function GET(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
    const botId = resolveBotId(request.nextUrl.searchParams.get("bot_id"));
    const pool = getDbPool();
    const dateKey = todayDateKey();
    const res = await pool.query<{
      date_key: string;
      content: string;
      seen_at: string | Date | null;
      created_at: string | Date;
    }>(
      `SELECT date_key, content, seen_at, created_at
       FROM ha2_proactive_messages
       WHERE user_id = $1 AND bot_id = $2 AND kind = $3 AND date_key = $4`,
      [user.id, botId, KINDS[botId], dateKey],
    );
    const row = res.rows[0];
    if (!row) return NextResponse.json({ message: null });
    return NextResponse.json({
      message: {
        date: row.date_key,
        content:
          botId === "archive"
            ? refreshLegacyArchiveDisplayText(row.content)
            : row.content,
        seen: Boolean(row.seen_at),
        createdAt:
          row.created_at instanceof Date
            ? row.created_at.toISOString()
            : new Date(row.created_at).toISOString(),
      },
    });
  } catch (error) {
    console.error("[today/proactive] GET", error);
    return NextResponse.json({ error: "读取主动消息失败" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
    const body = (await request.json().catch(() => null)) as {
      bot_id?: unknown;
    } | null;
    const botId = resolveBotId(
      body?.bot_id ?? request.nextUrl.searchParams.get("bot_id"),
    );
    const pool = getDbPool();
    await pool.query(
      `UPDATE ha2_proactive_messages
       SET seen_at = NOW()
       WHERE user_id = $1 AND bot_id = $2 AND seen_at IS NULL`,
      [user.id, botId],
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[today/proactive] POST", error);
    return NextResponse.json({ error: "更新已读失败" }, { status: 500 });
  }
}
