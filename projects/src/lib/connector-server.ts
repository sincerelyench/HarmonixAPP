/**
 * Server-side connector + memory persistence helpers (ha2 Postgres).
 */

import { randomUUID } from "crypto";
import type { Pool } from "pg";
import {
  CONNECTOR_CATALOG,
  isMemoryKind,
  normalizeRegion,
  type ConnectorDef,
  type ConnectorId,
  type ConnectorRegion,
  type ConnectorRequest,
  type ConnectorScopeDef,
  type ConnectorScopeState,
  type ConnectorScopeStatus,
  type ConnectorView,
  type MemoryItem,
  type MemoryKind,
  type MemorySource,
} from "@/lib/connectors";

export type ScopeRow = {
  connector_id: string;
  scope_id: string;
  status: string;
  reason: string | null;
  requested_at: string | Date | null;
  decided_at: string | Date | null;
  granted_at: string | Date | null;
  revoked_at: string | Date | null;
  updated_at: string | Date;
};

export type MemoryRow = {
  id: string;
  source: string;
  connector_id: string | null;
  scope_id: string | null;
  kind: string;
  content: string;
  confirmed: boolean;
  created_at: string | Date;
  updated_at: string | Date;
};

const SCOPE_STATUSES: ConnectorScopeStatus[] = [
  "not_requested",
  "pending",
  "granted",
  "denied",
  "revoked",
];

function normalizeStatus(value: unknown): ConnectorScopeStatus {
  return typeof value === "string" && (SCOPE_STATUSES as string[]).includes(value)
    ? (value as ConnectorScopeStatus)
    : "not_requested";
}

export function isConnectorConfigured(def: ConnectorDef): boolean {
  return def.envKeys.every((key) => Boolean(process.env[key]?.trim()));
}

function toMillis(value: string | Date | null | undefined): number | undefined {
  if (!value) return undefined;
  const ms = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(ms) ? ms : undefined;
}

export function scopeKey(connectorId: string, scopeId: string): string {
  return `${connectorId}:${scopeId}`;
}

export async function getConnectorRegion(
  pool: Pool,
  userId: string,
): Promise<ConnectorRegion> {
  const res = await pool.query<{ region: string }>(
    "SELECT region FROM ha2_connector_settings WHERE user_id = $1",
    [userId],
  );
  return normalizeRegion(res.rows[0]?.region);
}

export async function setConnectorRegion(
  pool: Pool,
  userId: string,
  region: ConnectorRegion,
): Promise<void> {
  await pool.query(
    `INSERT INTO ha2_connector_settings (user_id, region, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (user_id) DO UPDATE SET region = EXCLUDED.region, updated_at = NOW()`,
    [userId, region],
  );
}

export async function loadScopeRows(
  pool: Pool,
  userId: string,
): Promise<Map<string, ScopeRow>> {
  const res = await pool.query<ScopeRow>(
    `SELECT connector_id, scope_id, status, reason, requested_at, decided_at,
            granted_at, revoked_at, updated_at
     FROM ha2_connector_scopes WHERE user_id = $1`,
    [userId],
  );
  const map = new Map<string, ScopeRow>();
  for (const row of res.rows) map.set(scopeKey(row.connector_id, row.scope_id), row);
  return map;
}

export async function getScopeRow(
  pool: Pool,
  userId: string,
  connectorId: string,
  scopeId: string,
): Promise<ScopeRow | null> {
  const res = await pool.query<ScopeRow>(
    `SELECT connector_id, scope_id, status, reason, requested_at, decided_at,
            granted_at, revoked_at, updated_at
     FROM ha2_connector_scopes
     WHERE user_id = $1 AND connector_id = $2 AND scope_id = $3`,
    [userId, connectorId, scopeId],
  );
  return res.rows[0] ?? null;
}

export function serializeScopeState(
  def: ConnectorDef,
  scope: ConnectorScopeDef,
  row: ScopeRow | null | undefined,
): ConnectorScopeState {
  return {
    ...scope,
    status: normalizeStatus(row?.status),
    reason: row?.reason ?? undefined,
    requestedAt: toMillis(row?.requested_at),
    decidedAt: toMillis(row?.decided_at),
    grantedAt: toMillis(row?.granted_at),
    revokedAt: toMillis(row?.revoked_at),
  };
}

export function serializeConnectorViews(
  scopeRows: Map<string, ScopeRow>,
): ConnectorView[] {
  return CONNECTOR_CATALOG.map((def) => ({
    id: def.id,
    region: def.region,
    label: def.label,
    vendor: def.vendor,
    summary: def.summary,
    configured: isConnectorConfigured(def),
    scopes: def.scopes.map((scope) =>
      serializeScopeState(def, scope, scopeRows.get(scopeKey(def.id, scope.id))),
    ),
  }));
}

export function serializeConnectorRequest(
  def: ConnectorDef,
  scope: ConnectorScopeDef,
  reason: string,
): ConnectorRequest {
  return {
    connectorId: def.id,
    connectorLabel: def.label,
    scopeId: scope.id,
    scopeLabel: scope.label,
    scopeDescription: scope.description,
    reason: reason.slice(0, 200),
    status: "pending",
    configured: isConnectorConfigured(def),
  };
}

export function serializeMemoryRow(row: MemoryRow): MemoryItem {
  const source: MemorySource =
    row.source === "connector" || row.source === "manual" ? row.source : "conversation";
  const kind: MemoryKind = isMemoryKind(row.kind) ? row.kind : "context";
  return {
    id: row.id,
    source,
    connectorId: row.connector_id ?? undefined,
    scopeId: row.scope_id ?? undefined,
    kind,
    content: row.content,
    confirmed: row.confirmed,
    createdAt: toMillis(row.created_at) ?? 0,
    updatedAt: toMillis(row.updated_at) ?? 0,
  };
}

export async function loadMemoryItems(
  pool: Pool,
  userId: string,
  limit = 200,
): Promise<MemoryItem[]> {
  const res = await pool.query<MemoryRow>(
    `SELECT id, source, connector_id, scope_id, kind, content, confirmed,
            created_at, updated_at
     FROM ha2_memory_items
     WHERE user_id = $1
     ORDER BY updated_at DESC, created_at DESC
     LIMIT $2`,
    [userId, Math.min(Math.max(limit, 1), 500)],
  );
  return res.rows.map(serializeMemoryRow);
}

export async function insertMemoryIfNew(
  pool: Pool,
  input: {
    userId: string;
    source: MemorySource;
    connectorId?: string | null;
    scopeId?: string | null;
    kind: MemoryKind;
    content: string;
  },
): Promise<MemoryItem | null> {
  const connectorId = input.connectorId ?? null;
  const scopeId = input.scopeId ?? null;
  const res = await pool.query<MemoryRow>(
    `INSERT INTO ha2_memory_items
       (id, user_id, source, connector_id, scope_id, kind, content, confirmed, created_at, updated_at)
     SELECT $1, $2, $3, $4, $5, $6, $7, TRUE, NOW(), NOW()
     WHERE NOT EXISTS (
       SELECT 1 FROM ha2_memory_items
       WHERE user_id = $2 AND source = $3
         AND COALESCE(connector_id, '') = $8
         AND COALESCE(scope_id, '') = $9
         AND kind = $6 AND content = $7
     )
     RETURNING id, source, connector_id, scope_id, kind, content, confirmed,
               created_at, updated_at`,
    [
      `mem_${randomUUID()}`,
      input.userId,
      input.source,
      connectorId,
      scopeId,
      input.kind,
      input.content,
      connectorId ?? "",
      scopeId ?? "",
    ],
  );
  return res.rows[0] ? serializeMemoryRow(res.rows[0]) : null;
}

export function isConnectorIdValue(value: unknown): value is ConnectorId {
  return (
    typeof value === "string" && CONNECTOR_CATALOG.some((c) => c.id === value)
  );
}
