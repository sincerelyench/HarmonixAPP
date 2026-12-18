import { NextRequest, NextResponse } from "next/server";
import { resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { listEntryTopics } from "@/lib/profile-fields";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const currentUser = await resolveHa2UserFromRequest(request);
  if (!currentUser) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  return NextResponse.json({ entry_topics: listEntryTopics() });
}
