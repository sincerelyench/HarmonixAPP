import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema } from "@/lib/db";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { listProfileFieldEvents } from "@/lib/profile-field-db";
import {
  ProfileFieldValidationError,
  getFieldMeta,
} from "@/lib/profile-fields";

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
    const { searchParams } = new URL(request.url);
    const fieldKey = searchParams.get("field_key");
    if (fieldKey) getFieldMeta(fieldKey);
    const events = await listProfileFieldEvents(user.id, fieldKey);
    return NextResponse.json({ events });
  } catch (error) {
    if (error instanceof ProfileFieldValidationError) {
      return NextResponse.json(
        { error: error.message, code: "PROFILE_FIELD_VALIDATION_FAILED" },
        { status: 422 },
      );
    }
    console.error("[profile-fields/events GET]", error);
    return NextResponse.json({ error: "加载字段事件失败" }, { status: 500 });
  }
}
