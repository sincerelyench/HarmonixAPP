import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema } from "@/lib/db";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { ProfileFieldValidationError } from "@/lib/profile-fields";
import {
  parseProfileTurnRequest,
  processProfileTurn,
} from "@/lib/profile-turn";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const currentUser = await resolveHa2UserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    const user = await ensureHa2UserPersisted(currentUser).catch(() => currentUser);
    const body = await request.json().catch(() => null);
    const parsed = parseProfileTurnRequest(body);
    const response = await processProfileTurn(user.id, parsed);
    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof ProfileFieldValidationError) {
      return NextResponse.json(
        { error: error.message, code: "PROFILE_FIELD_VALIDATION_FAILED" },
        { status: 422 },
      );
    }
    console.error("[profile-fields/turn POST]", error);
    return NextResponse.json({ error: "处理对话轮次失败" }, { status: 500 });
  }
}
