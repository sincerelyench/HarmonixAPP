import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema, getDbPool } from "@/lib/db";
import { resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import {
  CONNECTOR_MEMORY_BOUNDARY,
  CONNECTOR_PRIVACY_NOTE,
  CONNECTOR_REGION_LABELS,
  normalizeRegion,
  type ConnectorRegion,
  type ConnectorRequest,
} from "@/lib/connectors";
import {
  getConnectorRegion,
  loadMemoryItems,
  loadScopeRows,
  serializeConnectorViews,
  setConnectorRegion,
} from "@/lib/connector-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
    const pool = getDbPool();
    const [region, scopeRows, memoryItems] = await Promise.all([
      getConnectorRegion(pool, user.id),
      loadScopeRows(pool, user.id),
      loadMemoryItems(pool, user.id),
    ]);
    const connectors = serializeConnectorViews(scopeRows);
    const pending: ConnectorRequest[] = connectors.flatMap((c) =>
      c.scopes
        .filter((s) => s.status === "pending")
        .map((s) => ({
          connectorId: c.id,
          connectorLabel: c.label,
          scopeId: s.id,
          scopeLabel: s.label,
          scopeDescription: s.description,
          reason: s.reason ?? "按需请求该范围授权",
          status: "pending" as const,
          configured: c.configured,
        })),
    );
    const counts = {
      connector: memoryItems.filter((m) => m.source === "connector").length,
      conversation: memoryItems.filter((m) => m.source === "conversation").length,
      manual: memoryItems.filter((m) => m.source === "manual").length,
    };
    return NextResponse.json({
      region,
      regions: CONNECTOR_REGION_LABELS,
      connectors,
      pending,
      memoryCounts: counts,
      privacyNote: CONNECTOR_PRIVACY_NOTE,
      boundary: CONNECTOR_MEMORY_BOUNDARY,
    });
  } catch (error) {
    console.error("[connectors] GET", error);
    return NextResponse.json({ error: "读取连接器状态失败" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
    const body = (await request.json().catch(() => null)) as {
      region?: unknown;
    } | null;
    if (body?.region !== "cn" && body?.region !== "intl") {
      return NextResponse.json({ error: "未知版本" }, { status: 400 });
    }
    const region: ConnectorRegion = normalizeRegion(body.region);
    const pool = getDbPool();
    await setConnectorRegion(pool, user.id, region);
    return NextResponse.json({ region });
  } catch (error) {
    console.error("[connectors] PUT", error);
    return NextResponse.json({ error: "保存连接器版本失败" }, { status: 500 });
  }
}
