import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema, getDbPool } from "@/lib/db";
import { resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { findScope } from "@/lib/connectors";
import { detectConnectorNeed } from "@/lib/connector-memory";
import {
  getConnectorRegion,
  getScopeRow,
  serializeConnectorRequest,
} from "@/lib/connector-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Progressive authorization: create a pending scope request only when needed.
 * Body: { text } (auto-detect need) or { connectorId, scopeId, reason }.
 */
export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
    const body = (await request.json().catch(() => null)) as {
      text?: unknown;
      connectorId?: unknown;
      scopeId?: unknown;
      reason?: unknown;
    } | null;
    const pool = getDbPool();
    const region = await getConnectorRegion(pool, user.id);

    let connectorId: string;
    let scopeId: string;
    let reason: string;

    if (body?.connectorId !== undefined || body?.scopeId !== undefined) {
      const found = findScope(body.connectorId, body.scopeId);
      if (!found) {
        return NextResponse.json({ error: "未知连接器或范围" }, { status: 400 });
      }
      if (found.connector.region !== region) {
        return NextResponse.json(
          { error: "该连接器属于其他版本，请先在设置中切换版本", code: "region_mismatch" },
          { status: 409 },
        );
      }
      connectorId = found.connector.id;
      scopeId = found.scope.id;
      reason =
        typeof body?.reason === "string" && body.reason.trim()
          ? body.reason.trim().slice(0, 200)
          : "用户在设置中请求授权";
    } else if (typeof body?.text === "string") {
      const need = detectConnectorNeed(body.text, region);
      if (!need) return NextResponse.json({ request: null });
      const found = findScope(need.connectorId, need.scopeId);
      if (!found) return NextResponse.json({ request: null });
      connectorId = found.connector.id;
      scopeId = found.scope.id;
      reason = need.reason;
    } else {
      return NextResponse.json({ error: "缺少 text 或 connectorId/scopeId" }, { status: 400 });
    }

    const found = findScope(connectorId, scopeId);
    if (!found) {
      return NextResponse.json({ error: "未知连接器或范围" }, { status: 400 });
    }
    const existing = await getScopeRow(pool, user.id, connectorId, scopeId);
    if (existing) {
      if (existing.status === "granted") {
        return NextResponse.json({ request: null, alreadyGranted: true });
      }
      if (existing.status === "pending") {
        return NextResponse.json({
          request: serializeConnectorRequest(
            found.connector,
            found.scope,
            existing.reason ?? reason,
          ),
          existing: true,
        });
      }
      if (existing.status === "denied" || existing.status === "revoked") {
        // Never nag: user can re-authorize explicitly in settings.
        return NextResponse.json({ request: null, suppressed: true });
      }
    }

    await pool.query(
      `INSERT INTO ha2_connector_scopes
         (user_id, connector_id, scope_id, status, reason, requested_at,
          decided_at, granted_at, revoked_at, updated_at)
       VALUES ($1, $2, $3, 'pending', $4, NOW(), NULL, NULL, NULL, NOW())
       ON CONFLICT (user_id, connector_id, scope_id) DO UPDATE
         SET status = 'pending',
             reason = EXCLUDED.reason,
             requested_at = NOW(),
             decided_at = NULL,
             granted_at = NULL,
             revoked_at = NULL,
             updated_at = NOW()
       WHERE ha2_connector_scopes.status = 'not_requested'`,
      [user.id, connectorId, scopeId, reason],
    );
    return NextResponse.json({
      request: serializeConnectorRequest(found.connector, found.scope, reason),
    });
  } catch (error) {
    console.error("[connectors/request] POST", error);
    return NextResponse.json({ error: "创建授权请求失败" }, { status: 500 });
  }
}
