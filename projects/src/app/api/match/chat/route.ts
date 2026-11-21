import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getDbPool, ensureHa2Schema } from "@/lib/db";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NOTICE =
  "已申请聊天。对方还没回复前，这里只有你发出的消息，不会编造对方的回复。";

async function loadThread(userId: string, candidateId: string) {
  const pool = getDbPool();
  const thread = await pool.query(
    `SELECT requested_at FROM ha2_harmony_threads
     WHERE user_id = $1 AND candidate_id = $2`,
    [userId, candidateId],
  );
  const messages = await pool.query(
    `SELECT id, content, created_at FROM ha2_harmony_messages
     WHERE user_id = $1 AND candidate_id = $2
     ORDER BY created_at ASC`,
    [userId, candidateId],
  );
  return {
    requested: Boolean(thread.rows[0]),
    requested_at: thread.rows[0]?.requested_at ?? null,
    messages: messages.rows.map((row) => ({
      id: row.id,
      sender: "me",
      content: row.content,
      created_at: row.created_at,
    })),
    notice: NOTICE,
  };
}

export async function GET(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "请先登录后再聊天" }, { status: 401 });
    }
    const candidateId = new URL(request.url).searchParams.get("candidateId") || "";
    if (!candidateId) {
      return NextResponse.json({ error: "缺少 candidateId" }, { status: 400 });
    }
    return NextResponse.json(await loadThread(user.id, candidateId));
  } catch (error) {
    console.error("[match/chat] GET", error);
    return NextResponse.json({ error: "读取合拍聊天失败" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "请先登录后再聊天" }, { status: 401 });
    }
    await ensureHa2UserPersisted(user);
    const body = (await request.json()) as {
      candidateId?: string;
      action?: "request" | "send";
      content?: string;
    };
    const candidateId = (body.candidateId || "").trim();
    if (!candidateId) {
      return NextResponse.json({ error: "缺少 candidateId" }, { status: 400 });
    }
    const pool = getDbPool();
    if (body.action === "send") {
      const text = (body.content || "").trim();
      if (!text) {
        return NextResponse.json({ error: "消息不能为空" }, { status: 400 });
      }
      await pool.query(
        `INSERT INTO ha2_harmony_threads (user_id, candidate_id)
         VALUES ($1, $2)
         ON CONFLICT (user_id, candidate_id) DO NOTHING`,
        [user.id, candidateId],
      );
      await pool.query(
        `INSERT INTO ha2_harmony_messages (id, user_id, candidate_id, content)
         VALUES ($1, $2, $3, $4)`,
        [randomUUID(), user.id, candidateId, text.slice(0, 2000)],
      );
    } else {
      await pool.query(
        `INSERT INTO ha2_harmony_threads (user_id, candidate_id)
         VALUES ($1, $2)
         ON CONFLICT (user_id, candidate_id) DO NOTHING`,
        [user.id, candidateId],
      );
    }
    const thread = await loadThread(user.id, candidateId);
    return NextResponse.json({ ...thread, status: "pending" });
  } catch (error) {
    console.error("[match/chat] POST", error);
    return NextResponse.json({ error: "合拍聊天失败" }, { status: 500 });
  }
}
