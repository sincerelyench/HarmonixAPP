import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema, getDbPool } from "@/lib/db";
import { resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import {
  buildMemoryBrief,
  CONNECTOR_MEMORY_BOUNDARY,
  isMemoryKind,
  type MemoryKind,
  type MemorySource,
} from "@/lib/connectors";
import { looksSensitive } from "@/lib/connector-memory";
import { insertMemoryIfNew, loadMemoryItems } from "@/lib/connector-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
    const pool = getDbPool();
    const items = await loadMemoryItems(pool, user.id);
    const counts = {
      connector: items.filter((m) => m.source === "connector").length,
      conversation: items.filter((m) => m.source === "conversation").length,
      manual: items.filter((m) => m.source === "manual").length,
    };
    return NextResponse.json({
      items,
      counts,
      brief: buildMemoryBrief(items),
      boundary: CONNECTOR_MEMORY_BOUNDARY,
    });
  } catch (error) {
    console.error("[memory] GET", error);
    return NextResponse.json({ error: "读取记忆失败" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
    const body = (await request.json().catch(() => null)) as {
      items?: unknown;
      kind?: unknown;
      content?: unknown;
      source?: unknown;
    } | null;
    if (body?.source === "connector") {
      return NextResponse.json(
        { error: "连接器记忆只能经授权范围同步写入" },
        { status: 400 },
      );
    }
    const source: MemorySource = body?.source === "manual" ? "manual" : "conversation";
    const rawItems = Array.isArray(body?.items)
      ? body.items.slice(0, 10)
      : [{ kind: body?.kind, content: body?.content }];
    const pool = getDbPool();
    const inserted = [];
    let skipped = 0;
    for (const raw of rawItems) {
      const item = (raw ?? {}) as { kind?: unknown; content?: unknown };
      const content =
        typeof item.content === "string" ? item.content.trim().slice(0, 300) : "";
      if (content.length < 2 || looksSensitive(content)) {
        skipped += 1;
        continue;
      }
      const kind: MemoryKind = isMemoryKind(item.kind) ? item.kind : "context";
      const saved = await insertMemoryIfNew(pool, {
        userId: user.id,
        source,
        kind,
        content,
      });
      if (saved) inserted.push(saved);
      else skipped += 1;
    }
    return NextResponse.json({ items: inserted, inserted: inserted.length, skipped });
  } catch (error) {
    console.error("[memory] POST", error);
    return NextResponse.json({ error: "写入记忆失败" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
    const pool = getDbPool();
    const id = request.nextUrl.searchParams.get("id");
    if (id) {
      const res = await pool.query(
        "DELETE FROM ha2_memory_items WHERE id = $1 AND user_id = $2",
        [id, user.id],
      );
      return NextResponse.json({ removed: res.rowCount ?? 0 });
    }
    const source = request.nextUrl.searchParams.get("source");
    if (source === "conversation" || source === "manual") {
      const res = await pool.query(
        "DELETE FROM ha2_memory_items WHERE user_id = $1 AND source = $2",
        [user.id, source],
      );
      return NextResponse.json({ removed: res.rowCount ?? 0 });
    }
    if (source === "connector") {
      const res = await pool.query(
        "DELETE FROM ha2_memory_items WHERE user_id = $1 AND source = 'connector'",
        [user.id],
      );
      return NextResponse.json({ removed: res.rowCount ?? 0 });
    }
    if (source === "all") {
      const res = await pool.query("DELETE FROM ha2_memory_items WHERE user_id = $1", [
        user.id,
      ]);
      return NextResponse.json({ removed: res.rowCount ?? 0 });
    }
    return NextResponse.json({ error: "缺少 id 或 source" }, { status: 400 });
  } catch (error) {
    console.error("[memory] DELETE", error);
    return NextResponse.json({ error: "撤回记忆失败" }, { status: 500 });
  }
}
