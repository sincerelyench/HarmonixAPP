import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema } from "@/lib/db";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import {
  deleteAllProfileFields,
  getProfileFieldMatrix,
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
    const { searchParams } = new URL(request.url);
    const entryKey = searchParams.get("entry_key");
    const sessionId = searchParams.get("session_id");
    const matrix = await getProfileFieldMatrix(user.id, {
      entryKey,
      sessionId,
    });
    return NextResponse.json(matrix);
  } catch (error) {
    console.error("[profile-fields GET]", error);
    if (error instanceof ProfileFieldValidationError) {
      return NextResponse.json(
        { error: error.message, code: "PROFILE_FIELD_VALIDATION_FAILED" },
        { status: 422 },
      );
    }
    return NextResponse.json({ error: "加载字段覆盖失败" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const currentUser = await resolveHa2UserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    const user = await ensureHa2UserPersisted(currentUser).catch(() => currentUser);
    const result = await deleteAllProfileFields(user.id);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[profile-fields DELETE]", error);
    return NextResponse.json({ error: "删除画像字段失败" }, { status: 500 });
  }
}
