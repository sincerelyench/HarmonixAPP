import { NextRequest, NextResponse } from "next/server";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import {
  declineReceivedInterest,
  listReceivedForUser,
  markReceivedSeen,
} from "@/lib/match-user-state";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await resolveHa2UserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }
    await ensureHa2UserPersisted(user).catch(() => user);
    await markReceivedSeen(user.id).catch(() => undefined);
    const received = await listReceivedForUser(user.id);
    return NextResponse.json({ user_id: user.id, received });
  } catch (error) {
    console.error("[match/received GET]", error);
    return NextResponse.json({ error: "加载收到的心动失败" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await resolveHa2UserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }
    await ensureHa2UserPersisted(user).catch(() => user);
    const body = await request.json();
    const matchId = String(body.matchId ?? body.match_id ?? "");
    const action = String(body.action || "decline");
    if (!matchId) {
      return NextResponse.json({ error: "缺少 matchId" }, { status: 400 });
    }
    if (action === "decline") {
      const reason = typeof body.reason === "string" ? body.reason : null;
      await declineReceivedInterest(user.id, matchId, reason, user.nickname);
      const received = await listReceivedForUser(user.id);
      return NextResponse.json({
        match_id: matchId,
        status: "declined",
        received,
        notice: "已婉拒",
      });
    }
    return NextResponse.json({ error: "不支持的 action" }, { status: 400 });
  } catch (error) {
    console.error("[match/received POST]", error);
    return NextResponse.json({ error: "操作失败" }, { status: 500 });
  }
}
