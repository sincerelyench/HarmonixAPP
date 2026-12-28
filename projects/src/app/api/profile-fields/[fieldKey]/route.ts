import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema } from "@/lib/db";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import {
  updateProfileField,
  type FieldUpdateAction,
  type FieldUpdatePayload,
} from "@/lib/profile-field-db";
import {
  ProfileFieldValidationError,
  getFieldMeta,
  isSourceType,
  isVisibility,
} from "@/lib/profile-fields";
import type { SourceType, Visibility } from "@/lib/profile-fields";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ACTIONS: FieldUpdateAction[] = [
  "set",
  "confirm",
  "correct",
  "skip",
  "not_applicable",
  "dispute",
  "delete",
];

function parsePayload(body: unknown): FieldUpdatePayload {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ProfileFieldValidationError("请求体无效");
  }
  const obj = body as Record<string, unknown>;
  const action = obj.action;
  if (typeof action !== "string" || !(ACTIONS as string[]).includes(action)) {
    throw new ProfileFieldValidationError(`无效 action: ${String(action)}`);
  }
  let sourceType: SourceType | null = null;
  if (obj.source_type != null) {
    if (!isSourceType(obj.source_type)) {
      throw new ProfileFieldValidationError(
        `无效来源类型: ${String(obj.source_type)}`,
      );
    }
    sourceType = obj.source_type;
  }
  let visibility: Visibility | null = null;
  if (obj.visibility != null) {
    if (!isVisibility(obj.visibility)) {
      throw new ProfileFieldValidationError(`无效可见性: ${String(obj.visibility)}`);
    }
    visibility = obj.visibility;
  }
  return {
    action: action as FieldUpdateAction,
    value: obj.value,
    source_type: sourceType,
    evidence_turn_ids: Array.isArray(obj.evidence_turn_ids)
      ? obj.evidence_turn_ids.map(String)
      : [],
    consent_scope: Array.isArray(obj.consent_scope)
      ? obj.consent_scope.map(String)
      : obj.consent_scope === null
        ? null
        : undefined,
    visibility,
    note: obj.note == null ? null : String(obj.note),
  };
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ fieldKey: string }> },
) {
  try {
    await ensureHa2Schema();
    const currentUser = await resolveHa2UserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    const user = await ensureHa2UserPersisted(currentUser).catch(() => currentUser);
    const { fieldKey } = await context.params;
    getFieldMeta(fieldKey);
    const body = await request.json().catch(() => null);
    const payload = parsePayload(body);
    const result = await updateProfileField(user.id, fieldKey, payload);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ProfileFieldValidationError) {
      return NextResponse.json(
        { error: error.message, code: "PROFILE_FIELD_VALIDATION_FAILED" },
        { status: 422 },
      );
    }
    console.error("[profile-fields/:fieldKey PATCH]", error);
    return NextResponse.json({ error: "更新字段失败" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ fieldKey: string }> },
) {
  try {
    await ensureHa2Schema();
    const currentUser = await resolveHa2UserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    const user = await ensureHa2UserPersisted(currentUser).catch(() => currentUser);
    const { fieldKey } = await context.params;
    getFieldMeta(fieldKey);
    const result = await updateProfileField(user.id, fieldKey, {
      action: "delete",
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ProfileFieldValidationError) {
      return NextResponse.json(
        { error: error.message, code: "PROFILE_FIELD_VALIDATION_FAILED" },
        { status: 422 },
      );
    }
    console.error("[profile-fields/:fieldKey DELETE]", error);
    return NextResponse.json({ error: "删除字段失败" }, { status: 500 });
  }
}
