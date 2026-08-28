import { NextRequest, NextResponse } from "next/server";
import { getMockCandidate } from "@/lib/match-candidates";
import { getBillingStatus, unlockPhoto, PRICE, PAYMENT_LABEL, PAYMENT_MODE } from "@/lib/match-billing";
import {
  ensureHa2UserPersisted,
  findHa2UserById,
  resolveHa2UserFromRequest,
} from "@/lib/ha2-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** @deprecated Prefer POST /api/match/billing with action=unlock_photo. Kept for older clients. */
export async function GET(request: NextRequest) {
  const sessionUser = await resolveHa2UserFromRequest(request);
  const userId =
    sessionUser?.id || request.nextUrl.searchParams.get("userId") || "";
  if (!userId) {
    return NextResponse.json({
      priceYuan: PRICE.per_action,
      paymentMode: PAYMENT_MODE,
      label: PAYMENT_LABEL,
      unlockedCandidateIds: [],
    });
  }
  if (sessionUser) await ensureHa2UserPersisted(sessionUser).catch(() => sessionUser);
  const status = await getBillingStatus(userId);
  return NextResponse.json({
    priceYuan: PRICE.per_action,
    paymentMode: PAYMENT_MODE,
    label: PAYMENT_LABEL,
    unlockedCandidateIds: status.unlockedCandidateIds,
    billing: status,
  });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    userId?: string;
    candidateId?: string;
    confirm?: boolean;
  };
  if (!body.confirm) {
    return NextResponse.json({ error: "请确认演示支付后再解锁", code: "CONFIRM_REQUIRED" }, { status: 400 });
  }
  if (!body.candidateId || !getMockCandidate(body.candidateId)) {
    return NextResponse.json({ error: "候选人不存在" }, { status: 404 });
  }
  const sessionUser = await resolveHa2UserFromRequest(request);
  const user =
    sessionUser
      ? await ensureHa2UserPersisted(sessionUser).catch(() => sessionUser)
      : body.userId
        ? await findHa2UserById(body.userId)
        : null;
  if (!user) {
    return NextResponse.json({ error: "请先登录后再申请看照片" }, { status: 401 });
  }
  const result = await unlockPhoto(user.id, body.candidateId);
  return NextResponse.json({
    ok: true,
    photoUnlocked: true,
    alreadyUnlocked: result.alreadyCovered,
    candidateId: body.candidateId,
    userId: user.id,
    priceYuan: PRICE.per_action,
    paymentMode: PAYMENT_MODE,
    label: PAYMENT_LABEL,
    billing: result.status,
    notice: "演示支付成功：仅对本候选人解锁照片（或由会员覆盖）。",
  });
}
