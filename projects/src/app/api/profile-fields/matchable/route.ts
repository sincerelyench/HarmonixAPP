import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema } from "@/lib/db";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { getMatchableProfileContext } from "@/lib/profile-field-db";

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
    return NextResponse.json(await getMatchableProfileContext(user.id));
  } catch (error) {
    console.error("[profile-fields/matchable GET]", error);
    return NextResponse.json({ error: "加载匹配可用字段失败" }, { status: 500 });
  }
}
