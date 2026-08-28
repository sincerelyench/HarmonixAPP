import { NextRequest, NextResponse } from "next/server";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { saveMatchFeedback } from "@/lib/match-user-state";
import { FEEDBACK_TAG_OPTIONS } from "@/lib/match-inbound";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ tags: FEEDBACK_TAG_OPTIONS });
}

export async function POST(request: NextRequest) {
  try {
    const user = await resolveHa2UserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }
    await ensureHa2UserPersisted(user).catch(() => user);
    const body = await request.json();
    const matchId = body.matchId ?? body.match_id;
    if (matchId == null) {
      return NextResponse.json({ error: "缺少 matchId" }, { status: 400 });
    }
    const text =
      typeof body.text === "string"
        ? body.text
        : typeof body.feedback_text === "string"
          ? body.feedback_text
          : null;
    const tags = Array.isArray(body.tags)
      ? body.tags.filter((t: unknown): t is string => typeof t === "string")
      : Array.isArray(body.feedback_tags)
        ? body.feedback_tags.filter((t: unknown): t is string => typeof t === "string")
        : null;
    await saveMatchFeedback(user.id, {
      matchId,
      candidateId: typeof body.candidateId === "string" ? body.candidateId : null,
      text,
      tags,
    });
    return NextResponse.json({
      match_id: matchId,
      feedback_saved: true,
      notice: "反馈已提交，谢谢你",
    });
  } catch (error) {
    console.error("[match/feedback]", error);
    return NextResponse.json({ error: "提交反馈失败" }, { status: 500 });
  }
}
