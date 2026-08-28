import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getDbPool, ensureHa2Schema } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const pool = getDbPool();
    const { searchParams } = new URL(request.url);
    const crushId = searchParams.get("crushId");

    if (!crushId) {
      return NextResponse.json({ error: "缺少 crushId" }, { status: 400 });
    }

    const result = await pool.query(
      `SELECT id, crush_id, role, content, ai_tool, ai_message, created_at
       FROM ha2_crush_conversations
       WHERE crush_id = $1
       ORDER BY created_at ASC`,
      [crushId],
    );

    return NextResponse.json({ messages: result.rows });
  } catch (error) {
    console.error("[crush-conversation] GET error:", error);
    return NextResponse.json({ error: "获取对话失败" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const pool = getDbPool();
    const body = await request.json();
    const { crushId, role, content, aiTool, aiMessage } = body as {
      crushId: string;
      role: "user" | "assistant" | "ai_tool" | "partner";
      content: string;
      aiTool?: string;
      aiMessage?: string;
    };

    if (!crushId || !content) {
      return NextResponse.json({ error: "缺少参数" }, { status: 400 });
    }

    const result = await pool.query(
      `INSERT INTO ha2_crush_conversations (id, crush_id, role, content, ai_tool, ai_message)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, crush_id, role, content, ai_tool, ai_message, created_at`,
      [randomUUID(), crushId, role, content, aiTool ?? null, aiMessage ?? null],
    );

    return NextResponse.json({ message: result.rows[0] });
  } catch (error) {
    console.error("[crush-conversation] POST error:", error);
    return NextResponse.json({ error: "保存消息失败" }, { status: 500 });
  }
}
