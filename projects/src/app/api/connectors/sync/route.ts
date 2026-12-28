import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema, getDbPool } from "@/lib/db";
import { findScope, isMemoryKind, type MemoryKind } from "@/lib/connectors";
import { looksSensitive } from "@/lib/connector-memory";
import {
  getScopeRow,
  insertMemoryIfNew,
  isConnectorConfigured,
} from "@/lib/connector-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Internal ingest for authorized connector scope summaries.
 * Requires: internal token + granted scope + configured OAuth credentials.
 * Real provider API adapters run server-side and post minimized summaries here.
 */
export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get("x-ha2-internal") || "";
    const expected = process.env.HA2_INTERNAL_TOKEN || "ha2-local-cron";
    if (token !== expected) {
      return NextResponse.json({ error: "无内部调用权限" }, { status: 401 });
    }
    await ensureHa2Schema();
    const body = (await request.json().catch(() => null)) as {
      userId?: unknown;
      connectorId?: unknown;
      scopeId?: unknown;
      items?: unknown;
    } | null;
    if (typeof body?.userId !== "string" || !body.userId.trim()) {
      return NextResponse.json({ error: "缺少 userId" }, { status: 400 });
    }
    const found = findScope(body?.connectorId, body?.scopeId);
    if (!found) {
      return NextResponse.json({ error: "未知连接器或范围" }, { status: 400 });
    }
    const { connector, scope } = found;
    const pool = getDbPool();
    const row = await getScopeRow(pool, body.userId, connector.id, scope.id);
    if (!row || row.status !== "granted") {
      return NextResponse.json(
        { error: "scope_not_granted", message: "该连接器范围未获用户授权，拒绝读取/写入。" },
        { status: 403 },
      );
    }
    if (!isConnectorConfigured(connector)) {
      return NextResponse.json(
        {
          error: "connector_not_configured",
          message: "服务端未配置该连接器 OAuth 凭证，无法同步真实数据。",
        },
        { status: 503 },
      );
    }
    const rawItems = Array.isArray(body?.items) ? body.items.slice(0, 50) : [];
    let inserted = 0;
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
        userId: body.userId,
        source: "connector",
        connectorId: connector.id,
        scopeId: scope.id,
        kind,
        content,
      });
      if (saved) inserted += 1;
      else skipped += 1;
    }
    return NextResponse.json({ inserted, skipped });
  } catch (error) {
    console.error("[connectors/sync] POST", error);
    return NextResponse.json({ error: "同步连接器记忆失败" }, { status: 500 });
  }
}
