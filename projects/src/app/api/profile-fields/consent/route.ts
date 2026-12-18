import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema } from "@/lib/db";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import {
  getProfileConsent,
  updateProfileConsent,
  type ConsentUpdatePayload,
} from "@/lib/profile-field-db";
import { ProfileFieldValidationError } from "@/lib/profile-fields";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const currentUser = await resolveHa2UserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    const user = await ensureHa2UserPersisted(currentUser).catch(() => currentUser);
    return NextResponse.json(await getProfileConsent(user.id));
  } catch (error) {
    console.error("[profile-fields/consent GET]", error);
    return NextResponse.json({ error: "加载授权失败" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const currentUser = await resolveHa2UserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    const user = await ensureHa2UserPersisted(currentUser).catch(() => currentUser);
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "请求体无效" }, { status: 400 });
    }
    const payload: ConsentUpdatePayload = {
      allowed_scopes: Array.isArray(body.allowed_scopes)
        ? body.allowed_scopes.map(String)
        : body.allowed_scopes === null
          ? null
          : undefined,
      add_scopes: Array.isArray(body.add_scopes) ? body.add_scopes.map(String) : [],
      remove_scopes: Array.isArray(body.remove_scopes)
        ? body.remove_scopes.map(String)
        : [],
      ai_processing_allowed:
        typeof body.ai_processing_allowed === "boolean"
          ? body.ai_processing_allowed
          : undefined,
    };
    return NextResponse.json(await updateProfileConsent(user.id, payload));
  } catch (error) {
    if (error instanceof ProfileFieldValidationError) {
      return NextResponse.json(
        { error: error.message, code: "PROFILE_FIELD_VALIDATION_FAILED" },
        { status: 422 },
      );
    }
    console.error("[profile-fields/consent POST]", error);
    return NextResponse.json({ error: "更新授权失败" }, { status: 500 });
  }
}
