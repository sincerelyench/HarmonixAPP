import { ensureHa2Schema, getDbPool } from "@/lib/db";
import {
  CONSENT_SCOPES,
  ProfileFieldValidationError,
  buildCoverageMatrix,
  checkInferenceGuard,
  getFieldMeta,
  isSourceType,
  isFieldStatus,
  listEntryTopics,
  normalizeFieldValue,
  safeMatchContext,
  selectNextQuestion,
  validateConsentScopes,
  validateVisibility,
  type CoverageMatrix,
  type CoverageUpdate,
  type FieldState,
  type FieldStatus,
  type NextQuestion,
  type ProfileTurnOutput,
  type SourceType,
  type Visibility,
} from "@/lib/profile-fields";
import type { PoolClient } from "pg";

export interface ConsentState {
  user_id: string;
  allowed_scopes: string[];
  revoked_scopes: string[];
  ai_processing_allowed: boolean;
  updated_at: string | null;
}

export interface ConsentUpdatePayload {
  allowed_scopes?: string[] | null;
  add_scopes?: string[];
  remove_scopes?: string[];
  ai_processing_allowed?: boolean | null;
}

export type FieldUpdateAction =
  | "set"
  | "confirm"
  | "correct"
  | "skip"
  | "not_applicable"
  | "dispute"
  | "delete";

export interface FieldUpdatePayload {
  action: FieldUpdateAction;
  value?: unknown;
  source_type?: SourceType | null;
  evidence_turn_ids?: string[];
  consent_scope?: string[] | null;
  visibility?: Visibility | null;
  note?: string | null;
}

export interface ApplyTurnOutputOptions {
  sessionId?: string | null;
  entryKey?: string | null;
  effectiveScopes?: string[] | null;
  allowSensitive?: boolean;
}

export interface ApplyTurnOutputResult {
  applied: boolean;
  discarded_reason: string | null;
  updated_fields: string[];
}

export interface ProfileFieldEvent {
  id: number;
  field_key: string;
  event_type: string;
  old_value: unknown;
  new_value: unknown;
  old_status: string | null;
  new_status: string | null;
  source_type: string | null;
  evidence_turn_ids: string[];
  actor: string;
  session_id: string | null;
  note: string | null;
  created_at: string | null;
}

function toIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  return [];
}

function serializeFieldRow(row: Record<string, unknown>): FieldState {
  return {
    field_key: String(row.field_key),
    profile_layer: row.profile_layer ? String(row.profile_layer) : undefined,
    value: row.value ?? null,
    status: isFieldStatus(row.status) ? row.status : "unknown",
    source_type: isSourceType(row.source_type) ? row.source_type : null,
    evidence_turn_ids: asStringArray(row.evidence_turn_ids),
    consent_scope: asStringArray(row.consent_scope),
    visibility: row.visibility ? String(row.visibility) : "match_summary",
    created_at: toIso(row.created_at),
    updated_at: toIso(row.updated_at),
  };
}

function serializeConsent(
  row: Record<string, unknown> | undefined,
  userId: string,
): ConsentState {
  if (!row) {
    return {
      user_id: userId,
      allowed_scopes: [...CONSENT_SCOPES],
      revoked_scopes: [],
      ai_processing_allowed: true,
      updated_at: null,
    };
  }
  return {
    user_id: userId,
    allowed_scopes: asStringArray(row.allowed_scopes),
    revoked_scopes: asStringArray(row.revoked_scopes),
    ai_processing_allowed: Boolean(row.ai_processing_allowed),
    updated_at: toIso(row.updated_at),
  };
}

async function fetchConsentRow(
  userId: string,
  client?: PoolClient,
): Promise<Record<string, unknown> | undefined> {
  const pool = client ?? getDbPool();
  const result = await pool.query(
    `SELECT user_id, allowed_scopes, revoked_scopes, ai_processing_allowed, updated_at
     FROM ha2_user_profile_consents
     WHERE user_id = $1
     LIMIT 1`,
    [userId],
  );
  return result.rows[0] as Record<string, unknown> | undefined;
}

async function ensureConsentRow(
  userId: string,
  client: PoolClient,
): Promise<Record<string, unknown>> {
  await client.query(
    `INSERT INTO ha2_user_profile_consents
       (user_id, allowed_scopes, revoked_scopes, ai_processing_allowed, updated_at)
     VALUES ($1, $2::jsonb, '[]'::jsonb, TRUE, NOW())
     ON CONFLICT (user_id) DO NOTHING`,
    [userId, JSON.stringify(CONSENT_SCOPES)],
  );
  const row = await fetchConsentRow(userId, client);
  return row as Record<string, unknown>;
}

export async function getProfileConsent(userId: string): Promise<ConsentState> {
  await ensureHa2Schema();
  const row = await fetchConsentRow(userId);
  return serializeConsent(row, userId);
}

export async function updateProfileConsent(
  userId: string,
  payload: ConsentUpdatePayload,
): Promise<ConsentState> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO ha2_user_profile_consents
         (user_id, allowed_scopes, revoked_scopes, ai_processing_allowed, updated_at)
       VALUES ($1, $2::jsonb, '[]'::jsonb, TRUE, NOW())
       ON CONFLICT (user_id) DO NOTHING`,
      [userId, JSON.stringify(CONSENT_SCOPES)],
    );
    const current = await fetchConsentRow(userId, client);
    let allowed =
      current && Array.isArray(current.allowed_scopes)
        ? asStringArray(current.allowed_scopes)
        : [...CONSENT_SCOPES];
    let revoked = current ? asStringArray(current.revoked_scopes) : [];
    let aiAllowed =
      current === undefined ? true : Boolean(current.ai_processing_allowed);

    if (payload.allowed_scopes != null) {
      allowed = validateConsentScopes(payload.allowed_scopes);
    }
    for (const scope of validateConsentScopes(payload.add_scopes ?? [])) {
      if (!allowed.includes(scope)) allowed.push(scope);
      revoked = revoked.filter((s) => s !== scope);
    }
    for (const scope of validateConsentScopes(payload.remove_scopes ?? [])) {
      allowed = allowed.filter((s) => s !== scope);
      if (!revoked.includes(scope)) revoked.push(scope);
    }
    if (payload.ai_processing_allowed != null) {
      aiAllowed = Boolean(payload.ai_processing_allowed);
    }

    const result = await client.query(
      `UPDATE ha2_user_profile_consents
       SET allowed_scopes = $2::jsonb,
           revoked_scopes = $3::jsonb,
           ai_processing_allowed = $4,
           updated_at = NOW()
       WHERE user_id = $1
       RETURNING user_id, allowed_scopes, revoked_scopes, ai_processing_allowed, updated_at`,
      [userId, JSON.stringify(allowed), JSON.stringify(revoked), aiAllowed],
    );
    await client.query("COMMIT");
    return serializeConsent(result.rows[0] as Record<string, unknown>, userId);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function revokeProfileConsent(
  userId: string,
  scopes?: string[] | null,
): Promise<ConsentState> {
  await ensureHa2Schema();
  const revoke =
    scopes && scopes.length > 0 ? validateConsentScopes(scopes) : [...CONSENT_SCOPES];
  const pool = getDbPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const row = await ensureConsentRow(userId, client);
    const allowed = asStringArray(row.allowed_scopes).filter(
      (scope) => !revoke.includes(scope),
    );
    const revoked = asStringArray(row.revoked_scopes);
    for (const scope of revoke) {
      if (!revoked.includes(scope)) revoked.push(scope);
    }
    const consentResult = await client.query(
      `UPDATE ha2_user_profile_consents
       SET allowed_scopes = $2::jsonb,
           revoked_scopes = $3::jsonb,
           updated_at = NOW()
       WHERE user_id = $1
       RETURNING user_id, allowed_scopes, revoked_scopes, ai_processing_allowed, updated_at`,
      [userId, JSON.stringify(allowed), JSON.stringify(revoked)],
    );

    const fields = await client.query(
      `SELECT field_key, status, source_type, consent_scope
       FROM ha2_user_profile_fields
       WHERE user_id = $1`,
      [userId],
    );
    for (const fieldRow of fields.rows) {
      const currentScopes = asStringArray(fieldRow.consent_scope);
      const nextScopes = currentScopes.filter((scope) => !revoke.includes(scope));
      if (nextScopes.length === currentScopes.length) continue;
      await client.query(
        `UPDATE ha2_user_profile_fields
         SET consent_scope = $3::jsonb, updated_at = NOW()
         WHERE user_id = $1 AND field_key = $2`,
        [userId, fieldRow.field_key, JSON.stringify(nextScopes)],
      );
      await client.query(
        `INSERT INTO ha2_user_profile_field_events
           (user_id, field_key, event_type, old_value, new_value, old_status, new_status,
            source_type, evidence_turn_ids, actor, session_id, note, created_at)
         VALUES ($1, $2, 'consent_revoked', NULL, NULL, $3, $3, $4, '[]'::jsonb,
                 'user', NULL, $5, NOW())`,
        [
          userId,
          fieldRow.field_key,
          fieldRow.status,
          fieldRow.source_type,
          `撤回授权范围: ${revoke.join(", ")}`,
        ],
      );
    }
    await client.query("COMMIT");
    return serializeConsent(consentResult.rows[0] as Record<string, unknown>, userId);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function getStoredProfileFields(
  userId: string,
  client?: PoolClient,
): Promise<Record<string, FieldState>> {
  await ensureHa2Schema();
  const pool = client ?? getDbPool();
  const result = await pool.query(
    `SELECT field_key, profile_layer, value, status, source_type, evidence_turn_ids,
            consent_scope, visibility, created_at, updated_at
     FROM ha2_user_profile_fields
     WHERE user_id = $1`,
    [userId],
  );
  const stored: Record<string, FieldState> = {};
  for (const row of result.rows) {
    const serialized = serializeFieldRow(row as Record<string, unknown>);
    if (serialized.field_key) stored[serialized.field_key] = serialized;
  }
  return stored;
}

export interface ProfileFieldMatrixResponse extends CoverageMatrix {
  user_id: string;
  entry_topics: ReturnType<typeof listEntryTopics>;
  next_question: NextQuestion;
  session_state?: Record<string, unknown> | null;
}

export async function getProfileFieldSessionState(
  userId: string,
  sessionId: string,
): Promise<Record<string, unknown> | null> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const result = await pool.query(
    `SELECT id, entry_key, current_field_key, last_turn_id, safety_flags,
            coverage_snapshot, prompt_version, updated_at
     FROM ha2_onboarding_sessions
     WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)
     LIMIT 1`,
    [sessionId, userId],
  );
  const row = result.rows[0] as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    ...row,
    updated_at: toIso(row.updated_at),
  };
}

export async function getProfileFieldMatrix(
  userId: string,
  opts: { entryKey?: string | null; sessionId?: string | null } = {},
): Promise<ProfileFieldMatrixResponse> {
  await ensureHa2Schema();
  const stored = await getStoredProfileFields(userId);
  const matrix = buildCoverageMatrix(stored);
  const response: ProfileFieldMatrixResponse = {
    ...matrix,
    user_id: userId,
    entry_topics: listEntryTopics(),
    next_question: selectNextQuestion(stored, { entryKey: opts.entryKey }),
  };
  if (opts.sessionId) {
    response.session_state = await getProfileFieldSessionState(
      userId,
      opts.sessionId,
    );
  }
  return response;
}

function eventTypeForStatus(
  status: FieldStatus,
  oldStatus: string | undefined,
  oldValue: unknown,
  nextValue: unknown,
): string {
  if (oldStatus === "confirmed" && status === "confirmed" && oldValue !== nextValue) {
    return "corrected";
  }
  if (oldStatus === "candidate" && status === "confirmed") return "confirmed";
  switch (status) {
    case "candidate":
      return "extracted";
    case "confirmed":
      return "confirmed";
    case "disputed":
      return "disputed";
    case "skipped":
      return "skipped";
    case "not_applicable":
      return "not_applicable";
    case "unknown":
      return "cleared";
    default:
      return status;
  }
}

export async function updateProfileField(
  userId: string,
  fieldKey: string,
  payload: FieldUpdatePayload,
): Promise<Record<string, unknown>> {
  await ensureHa2Schema();
  const meta = getFieldMeta(fieldKey);
  const pool = getDbPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existingResult = await client.query(
      `SELECT field_key, profile_layer, value, status, source_type, evidence_turn_ids,
              consent_scope, visibility, created_at, updated_at
       FROM ha2_user_profile_fields
       WHERE user_id = $1 AND field_key = $2
       FOR UPDATE`,
      [userId, fieldKey],
    );
    const existingRow = existingResult.rows[0] as Record<string, unknown> | undefined;
    const old = existingRow ? serializeFieldRow(existingRow) : undefined;

    if (payload.action === "delete") {
      if (existingRow) {
        await client.query(
          `DELETE FROM ha2_user_profile_fields WHERE user_id = $1 AND field_key = $2`,
          [userId, fieldKey],
        );
        await client.query(
          `INSERT INTO ha2_user_profile_field_events
             (user_id, field_key, event_type, old_value, new_value, old_status, new_status,
              source_type, evidence_turn_ids, actor, session_id, note, created_at)
           VALUES ($1, $2, 'deleted', $3::jsonb, NULL, $4, NULL, NULL, '[]'::jsonb,
                   'user', NULL, $5, NOW())`,
          [
            userId,
            fieldKey,
            old?.value == null ? null : JSON.stringify(old.value),
            old?.status ?? null,
            payload.note || "用户删除字段",
          ],
        );
      }
      await client.query("COMMIT");
      return { field_key: fieldKey, deleted: true };
    }

    const statusMap: Record<Exclude<FieldUpdateAction, "delete">, FieldStatus> = {
      set: "candidate",
      confirm: "confirmed",
      correct: "confirmed",
      skip: "skipped",
      not_applicable: "not_applicable",
      dispute: "disputed",
    };
    const action = payload.action;
    const newStatus = statusMap[action];

    let value: unknown = null;
    if (action === "set" || action === "confirm" || action === "correct") {
      const rawValue = payload.value !== undefined ? payload.value : old?.value;
      if (rawValue == null) {
        throw new ProfileFieldValidationError(
          `${fieldKey} 需要提供 value`,
          fieldKey,
        );
      }
      value = normalizeFieldValue(fieldKey, rawValue);
      checkInferenceGuard(fieldKey);
    }

    const defaultSource: SourceType =
      action === "confirm" || action === "correct"
        ? "C"
        : isSourceType(old?.source_type)
          ? old.source_type
          : "D";
    const sourceType = payload.source_type ?? defaultSource;
    if (!isSourceType(sourceType)) {
      throw new ProfileFieldValidationError(`无效来源类型: ${String(sourceType)}`);
    }

    const consent = await fetchConsentRow(userId, client);
    const allowedScopes = consent
      ? asStringArray(consent.allowed_scopes)
      : [...CONSENT_SCOPES];
    let consentScope: string[];
    if (payload.consent_scope != null) {
      consentScope = validateConsentScopes(payload.consent_scope);
    } else if (old?.consent_scope && old.consent_scope.length > 0) {
      consentScope = old.consent_scope;
    } else {
      const defaults = (meta.default_consent_scope ?? ["onboarding"]).filter((s) =>
        allowedScopes.includes(s),
      );
      consentScope = defaults.length > 0 ? defaults : ["onboarding"];
    }
    const visibility =
      payload.visibility ??
      (old?.visibility ? validateVisibility(old.visibility) : meta.visibility);

    const updated = await client.query(
      `INSERT INTO ha2_user_profile_fields
         (user_id, field_key, profile_layer, value, status, source_type,
          evidence_turn_ids, consent_scope, visibility, created_at, updated_at)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7::jsonb, $8::jsonb, $9, NOW(), NOW())
       ON CONFLICT (user_id, field_key) DO UPDATE SET
         profile_layer = EXCLUDED.profile_layer,
         value = EXCLUDED.value,
         status = EXCLUDED.status,
         source_type = EXCLUDED.source_type,
         evidence_turn_ids = CASE
           WHEN jsonb_array_length(EXCLUDED.evidence_turn_ids) > 0
             THEN EXCLUDED.evidence_turn_ids
           ELSE ha2_user_profile_fields.evidence_turn_ids
         END,
         consent_scope = EXCLUDED.consent_scope,
         visibility = EXCLUDED.visibility,
         updated_at = NOW()
       RETURNING field_key, profile_layer, value, status, source_type, evidence_turn_ids,
                 consent_scope, visibility, created_at, updated_at`,
      [
        userId,
        fieldKey,
        meta.profile_layer,
        value == null ? null : JSON.stringify(value),
        newStatus,
        sourceType,
        JSON.stringify(payload.evidence_turn_ids ?? []),
        JSON.stringify(consentScope),
        visibility,
      ],
    );

    const eventType = {
      set: "candidate_set",
      confirm: "confirmed",
      correct: "corrected",
      skip: "skipped",
      not_applicable: "not_applicable",
      dispute: "disputed",
    }[action];
    await client.query(
      `INSERT INTO ha2_user_profile_field_events
         (user_id, field_key, event_type, old_value, new_value, old_status, new_status,
          source_type, evidence_turn_ids, actor, session_id, note, created_at)
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, $8, $9::jsonb,
               'user', NULL, $10, NOW())`,
      [
        userId,
        fieldKey,
        eventType,
        old?.value == null ? null : JSON.stringify(old.value),
        value == null ? null : JSON.stringify(value),
        old?.status ?? null,
        newStatus,
        sourceType,
        JSON.stringify(payload.evidence_turn_ids ?? []),
        payload.note ?? null,
      ],
    );
    await client.query("COMMIT");
    return serializeFieldRow(updated.rows[0] as Record<string, unknown>) as unknown as Record<
      string,
      unknown
    >;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function applyTurnOutputToProfile(
  userId: string,
  output: ProfileTurnOutput,
  opts: ApplyTurnOutputOptions = {},
): Promise<ApplyTurnOutputResult> {
  await ensureHa2Schema();
  if (output.safety_flag) {
    return { applied: false, discarded_reason: "safety", updated_fields: [] };
  }
  const allowSensitive = opts.allowSensitive ?? true;
  const pool = getDbPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const consentRow = await fetchConsentRow(userId, client);
    const userAllowed = consentRow
      ? asStringArray(consentRow.allowed_scopes)
      : [...CONSENT_SCOPES];
    const scopeCeiling =
      opts.effectiveScopes == null
        ? new Set(userAllowed)
        : new Set(userAllowed.filter((scope) => opts.effectiveScopes!.includes(scope)));

    const storedResult = await client.query(
      `SELECT field_key, profile_layer, value, status, source_type, evidence_turn_ids,
              consent_scope, visibility, created_at, updated_at
       FROM ha2_user_profile_fields
       WHERE user_id = $1
       FOR UPDATE`,
      [userId],
    );
    const stored = new Map<string, FieldState>();
    for (const row of storedResult.rows) {
      const state = serializeFieldRow(row as Record<string, unknown>);
      if (state.field_key) stored.set(state.field_key, state);
    }

    const combined = new Map<string, CoverageUpdate>();
    for (const update of output.coverage_updates) {
      combined.set(update.field_key, update);
    }
    for (const signal of output.candidate_signals) {
      if (combined.has(signal.field_key)) continue;
      combined.set(signal.field_key, {
        field_key: signal.field_key,
        value: signal.value,
        status: "candidate",
        source_type: signal.source_type,
        evidence_turn_ids: signal.evidence_turn_ids,
        evidence_text: signal.evidence_text ?? null,
        inferred_from: signal.inferred_from ?? [],
        consent_scope: null,
        visibility: null,
        note: signal.reason ?? null,
      });
    }

    const updatedFields: string[] = [];
    for (const [fieldKey, update] of combined.entries()) {
      const meta = getFieldMeta(fieldKey);
      const existing = stored.get(fieldKey);
      if (
        existing &&
        ["skipped", "not_applicable"].includes(existing.status ?? "unknown")
      ) {
        continue;
      }
      if (existing?.status === "confirmed" && update.status === "candidate") continue;
      if (meta.sensitive && !allowSensitive) continue;

      let scopes = update.consent_scope
        ? [...update.consent_scope]
        : [...(existing?.consent_scope?.length ? existing.consent_scope : meta.default_consent_scope ?? ["onboarding"])];
      scopes = scopes.filter((scope) => scopeCeiling.has(scope));
      if (
        scopes.length === 0 &&
        !["skipped", "not_applicable", "disputed"].includes(update.status)
      ) {
        if (scopeCeiling.has("onboarding")) {
          scopes = ["onboarding"];
        } else {
          continue;
        }
      }
      const visibility =
        update.visibility ??
        (existing?.visibility ? validateVisibility(existing.visibility) : null) ??
        meta.visibility ??
        "match_summary";
      validateVisibility(visibility);

      const oldStatus = existing?.status;
      const oldValue = existing?.value;
      const evidenceIds = [...(existing?.evidence_turn_ids ?? [])];
      for (const turnId of update.evidence_turn_ids ?? []) {
        if (!evidenceIds.includes(turnId)) evidenceIds.push(turnId);
      }
      const nextValue = update.value ?? null;

      await client.query(
        `INSERT INTO ha2_user_profile_fields
           (user_id, field_key, profile_layer, value, status, source_type,
            evidence_turn_ids, consent_scope, visibility, created_at, updated_at)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7::jsonb, $8::jsonb, $9, NOW(), NOW())
         ON CONFLICT (user_id, field_key) DO UPDATE SET
           profile_layer = EXCLUDED.profile_layer,
           value = EXCLUDED.value,
           status = EXCLUDED.status,
           source_type = EXCLUDED.source_type,
           evidence_turn_ids = EXCLUDED.evidence_turn_ids,
           consent_scope = EXCLUDED.consent_scope,
           visibility = EXCLUDED.visibility,
           updated_at = NOW()`,
        [
          userId,
          fieldKey,
          meta.profile_layer,
          nextValue == null ? null : JSON.stringify(nextValue),
          update.status,
          update.source_type,
          JSON.stringify(evidenceIds),
          JSON.stringify(scopes),
          visibility,
        ],
      );
      updatedFields.push(fieldKey);

      const eventType = eventTypeForStatus(
        update.status,
        oldStatus,
        oldValue,
        nextValue,
      );
      await client.query(
        `INSERT INTO ha2_user_profile_field_events
           (user_id, field_key, event_type, old_value, new_value, old_status, new_status,
            source_type, evidence_turn_ids, actor, session_id, note, created_at)
         VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, $8, $9::jsonb,
                 $10, $11, $12, NOW())`,
        [
          userId,
          fieldKey,
          eventType,
          oldValue == null ? null : JSON.stringify(oldValue),
          nextValue == null ? null : JSON.stringify(nextValue),
          oldStatus ?? null,
          update.status,
          update.source_type,
          JSON.stringify(update.evidence_turn_ids ?? []),
          update.source_type.startsWith("D") ? "ai" : "user",
          opts.sessionId ?? null,
          update.note ?? null,
        ],
      );
      stored.set(fieldKey, {
        field_key: fieldKey,
        profile_layer: meta.profile_layer,
        value: nextValue,
        status: update.status,
        source_type: update.source_type,
        evidence_turn_ids: evidenceIds,
        consent_scope: scopes,
        visibility,
      });
    }
    await client.query("COMMIT");
    return {
      applied: true,
      discarded_reason: null,
      updated_fields: updatedFields,
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteAllProfileFields(
  userId: string,
): Promise<{ user_id: string; deleted_fields: number; deleted_events: number }> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const fields = await client.query(
      `DELETE FROM ha2_user_profile_fields WHERE user_id = $1`,
      [userId],
    );
    const events = await client.query(
      `DELETE FROM ha2_user_profile_field_events WHERE user_id = $1`,
      [userId],
    );
    await client.query("COMMIT");
    return {
      user_id: userId,
      deleted_fields: fields.rowCount ?? 0,
      deleted_events: events.rowCount ?? 0,
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function getMatchableProfileContext(
  userId: string,
): Promise<{
  user_id: string;
  usable_fields: Array<Record<string, unknown>>;
  unknown_fields: string[];
  rules: Record<string, boolean>;
}> {
  await ensureHa2Schema();
  const consent = await getProfileConsent(userId);
  const stored = await getStoredProfileFields(userId);
  const context = safeMatchContext(stored, consent.allowed_scopes);
  return {
    user_id: userId,
    usable_fields: context.usable_fields,
    unknown_fields: context.unknown_fields,
    rules: context.rules,
  };
}

export async function listProfileFieldEvents(
  userId: string,
  fieldKey?: string | null,
): Promise<ProfileFieldEvent[]> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const params: string[] = [userId];
  let sql = `SELECT id, field_key, event_type, old_value, new_value, old_status, new_status,
                    source_type, evidence_turn_ids, actor, session_id, note, created_at
             FROM ha2_user_profile_field_events
             WHERE user_id = $1`;
  if (fieldKey) {
    params.push(fieldKey);
    sql += ` AND field_key = $2`;
  }
  sql += ` ORDER BY created_at DESC LIMIT 200`;
  const result = await pool.query(sql, params);
  return result.rows.map((raw) => {
    const row = raw as Record<string, unknown>;
    return {
      id: Number(row.id),
      field_key: String(row.field_key),
      event_type: String(row.event_type),
      old_value: row.old_value ?? null,
      new_value: row.new_value ?? null,
      old_status: row.old_status == null ? null : String(row.old_status),
      new_status: row.new_status == null ? null : String(row.new_status),
      source_type: row.source_type == null ? null : String(row.source_type),
      evidence_turn_ids: asStringArray(row.evidence_turn_ids),
      actor: String(row.actor ?? "user"),
      session_id: row.session_id == null ? null : String(row.session_id),
      note: row.note == null ? null : String(row.note),
      created_at: toIso(row.created_at),
    };
  });
}

export async function recordTurnSessionState(
  userId: string,
  sessionId: string,
  data: {
    entryKey?: string | null;
    currentFieldKey?: string | null;
    turnId?: string | null;
    safetyFlag?: boolean;
    coverageCounts?: Record<string, number> | null;
  },
): Promise<void> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const existing = await pool.query(
    `SELECT safety_flags FROM ha2_onboarding_sessions
     WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)
     LIMIT 1`,
    [sessionId, userId],
  );
  if (existing.rows.length === 0) return;
  const safetyFlags = asStringArray(
    (existing.rows[0] as Record<string, unknown>).safety_flags,
  );
  if (data.safetyFlag && data.turnId && !safetyFlags.includes(data.turnId)) {
    safetyFlags.push(data.turnId);
  }
  await pool.query(
    `UPDATE ha2_onboarding_sessions
     SET entry_key = COALESCE($2, entry_key),
         current_field_key = COALESCE($3, current_field_key),
         last_turn_id = COALESCE($4, last_turn_id),
         safety_flags = $5::jsonb,
         coverage_snapshot = COALESCE($6::jsonb, coverage_snapshot),
         prompt_version = 'v1.1',
         updated_at = NOW()
     WHERE id = $1 AND (user_id = $7 OR user_id IS NULL)`,
    [
      sessionId,
      data.entryKey ?? null,
      data.currentFieldKey ?? null,
      data.turnId ?? null,
      JSON.stringify(safetyFlags),
      data.coverageCounts ? JSON.stringify(data.coverageCounts) : null,
      userId,
    ],
  );
}
