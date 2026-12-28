import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema } from "@/lib/db";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { revokeProfileConsent } from "@/lib/profile-field-db";
import { ProfileFieldValidationError } from "@/lib/profile-fields";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const currentUser = await resolveHa2UserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    const user = await ensureHa2UserPersisted(currentUser).catch(() => currentUser);
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const scopes = Array.isArray(body?.scopes) ? body!.scopes.map(String) : null;
    return NextResponse.json(await revokeProfileConsent(user.id, scopes));
  } catch (error) {
    if (error instanceof ProfileFieldValidationError) {
      return NextResponse.json(
        { error: error.message, code: "PROFILE_FIELD_VALIDATION_FAILED" },
        { status: 422 },
      );
    }
    console.error("[profile-fields/consent/revoke POST]", error);
    return NextResponse.json({ error: "撤回授权失败" }, { status: 500 });
  }
}
