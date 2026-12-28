import { NextRequest, NextResponse } from "next/server";
import { buildTodayBriefForUser } from "@/lib/today-server";
import { resolveHa2UserFromRequest } from "@/lib/ha2-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
    const refresh = request.nextUrl.searchParams.get("refresh") === "1";
    const brief = await buildTodayBriefForUser(user.id, { refresh });
    return NextResponse.json({ brief });
  } catch (error) {
    console.error("[today/brief] GET", error);
    return NextResponse.json({ error: "生成今日简报失败" }, { status: 500 });
  }
}
