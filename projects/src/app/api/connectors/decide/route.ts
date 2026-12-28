import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema, getDbPool } from "@/lib/db";
import { resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { findScope } from "@/lib/connectors";
import {
  getScopeRow,
  isConnectorConfigured,
  serializeScopeState,
} from "@/lib/connector-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Approve / deny / revoke a specific connector scope. */
export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
    const body = (await request.json().catch(() => null)) as {
      connectorId?: unknown;
      scopeId?: unknown;
      decision?: unknown;
    } | null;
    const found = findScope(body?.connectorId, body?.scopeId);
    if (!found) {
      return NextResponse.json({ error: "未知连接器或范围" }, { status: 400 });
    }
    const decision = body?.decision;
    if (decision !== "grant" && decision !== "deny" && decision !== "revoke") {
      return NextResponse.json({ error: "未知操作" }, { status: 400 });
    }
    const { connector, scope } = found;
    const pool = getDbPool();
    let removedMemory = 0;

    if (decision === "grant") {
      await pool.query(
        `INSERT INTO ha2_connector_scopes
           (user_id, connector_id, scope_id, status, reason, requested_at,
            decided_at, granted_at, revoked_at, updated_at)
         VALUES ($1, $2, $3, 'granted', '用户在设置中授权', NOW(), NOW(), NOW(), NULL, NOW())
         ON CONFLICT (user_id, connector_id, scope_id) DO UPDATE
           SET status = 'granted',
               decided_at = NOW(),
               granted_at = NOW(),
               revoked_at = NULL,
               reason = COALESCE(ha2_connector_scopes.reason, EXCLUDED.reason),
               updated_at = NOW()`,
        [user.id, connector.id, scope.id],
      );
    } else if (decision === "deny") {
      await pool.query(
        `INSERT INTO ha2_connector_scopes
           (user_id, connector_id, scope_id, status, reason, requested_at,
            decided_at, granted_at, revoked_at, updated_at)
         VALUES ($1, $2, $3, 'denied', '用户拒绝该范围', NOW(), NOW(), NULL, NULL, NOW())
         ON CONFLICT (user_id, connector_id, scope_id) DO UPDATE
           SET status = 'denied',
               decided_at = NOW(),
               revoked_at = NULL,
               updated_at = NOW()`,
        [user.id, connector.id, scope.id],
      );
    } else {
      await pool.query(
        `INSERT INTO ha2_connector_scopes
           (user_id, connector_id, scope_id, status, reason, requested_at,
            decided_at, granted_at, revoked_at, updated_at)
         VALUES ($1, $2, $3, 'revoked', NULL, NULL, NOW(), NULL, NOW(), NOW())
         ON CONFLICT (user_id, connector_id, scope_id) DO UPDATE
           SET status = 'revoked',
               decided_at = NOW(),
               revoked_at = NOW(),
               updated_at = NOW()`,
        [user.id, connector.id, scope.id],
      );
      const del = await pool.query(
        `DELETE FROM ha2_memory_items
         WHERE user_id = $1 AND source = 'connector'
           AND connector_id = $2 AND scope_id = $3`,
        [user.id, connector.id, scope.id],
      );
      removedMemory = del.rowCount ?? 0;
    }

    const row = await getScopeRow(pool, user.id, connector.id, scope.id);
    const configured = isConnectorConfigured(connector);
    let note = "";
    if (decision === "grant") {
      note = configured
        ? "已授权该范围；同步由服务端按范围拉取摘要。"
        : "已记录授权；服务端未配置该连接器 OAuth 凭证，尚未读取或同步任何真实数据。";
    } else if (decision === "deny") {
      note = "已拒绝该范围，不会读取对应数据。";
    } else if (decision === "revoke") {
      note = `已撤回该范围授权，并清理 ${removedMemory} 条连接器记忆。`;
    }
    return NextResponse.json({
      scope: serializeScopeState(connector, scope, row),
      connectorId: connector.id,
      scopeId: scope.id,
      decision,
      configured,
      removedMemory,
      note,
    });
  } catch (error) {
    console.error("[connectors/decide] POST", error);
    return NextResponse.json({ error: "更新授权失败" }, { status: 500 });
  }
}
