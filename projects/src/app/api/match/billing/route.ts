import { NextRequest, NextResponse } from "next/server";
import {
  PLAN_CATALOG,
  PAYMENT_LABEL,
  PAYMENT_MODE,
  PRICE,
  addMatchSlot,
  getBillingStatus,
  purchasePlan,
  unlockPhoto,
  type ActionCode,
  type PlanCode,
} from "@/lib/match-billing";
import {
  ensureHa2UserPersisted,
  findHa2UserById,
  resolveHa2UserFromRequest,
} from "@/lib/ha2-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function resolveUser(request: NextRequest, bodyUserId?: string) {
  const sessionUser = await resolveHa2UserFromRequest(request);
  if (sessionUser) {
    return ensureHa2UserPersisted(sessionUser).catch(() => sessionUser);
  }
  const userId = (bodyUserId || request.nextUrl.searchParams.get("userId") || "").trim();
  if (!userId) return null;
  return findHa2UserById(userId);
}

export async function GET(request: NextRequest) {
  try {
    const user = await resolveUser(request);
    const catalog = {
      currency: "CNY",
      paymentMode: PAYMENT_MODE,
      paymentLabel: PAYMENT_LABEL,
      perActionPriceYuan: PRICE.per_action,
      plans: PLAN_CATALOG,
    };
    if (!user) {
      return NextResponse.json({
        ...catalog,
        status: {
          ...catalog,
          hasActiveCoverage: false,
          activePlan: null,
          activePlanTitle: null,
          refundPromise: false,
          refundStatus: "none",
          startedAt: null,
          expiresAt: null,
          unlockedCandidateIds: [],
          extraMatchSlots: 0,
          notice: "登录后可购买合拍套餐或按次解锁。",
        },
      });
    }
    const status = await getBillingStatus(user.id);
    return NextResponse.json({ ...catalog, status, userId: user.id });
  } catch (error) {
    console.error("[match/billing] GET", error);
    return NextResponse.json({ error: "获取计费状态失败" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      userId?: string;
      confirm?: boolean;
      kind?: "plan" | "action";
      planCode?: PlanCode;
      action?: ActionCode;
      candidateId?: string;
    };
    if (!body.confirm) {
      return NextResponse.json(
        { error: "请确认演示支付后再继续", code: "CONFIRM_REQUIRED" },
        { status: 400 },
      );
    }
    const user = await resolveUser(request, body.userId);
    if (!user) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }

    if (body.kind === "plan") {
      if (body.planCode !== "guarantee_3y" && body.planCode !== "lifetime") {
        return NextResponse.json({ error: "无效套餐" }, { status: 400 });
      }
      const status = await purchasePlan(user.id, body.planCode);
      return NextResponse.json({
        ok: true,
        paymentMode: PAYMENT_MODE,
        paymentLabel: PAYMENT_LABEL,
        status,
        notice:
          body.planCode === "guarantee_3y"
            ? "演示支付成功：三年保障包已生效（退款承诺为产品说明，非自动退款）。"
            : "演示支付成功：永久会员已生效（无退款承诺）。",
      });
    }

    if (body.action === "unlock_photo") {
      if (!body.candidateId) {
        return NextResponse.json({ error: "缺少 candidateId" }, { status: 400 });
      }
      const result = await unlockPhoto(user.id, body.candidateId);
      return NextResponse.json({
        ok: true,
        paymentMode: PAYMENT_MODE,
        paymentLabel: PAYMENT_LABEL,
        action: body.action,
        alreadyCovered: result.alreadyCovered,
        photoUnlocked: true,
        status: result.status,
        notice: result.alreadyCovered
          ? result.status.hasActiveCoverage
            ? "已由保障包/永久会员覆盖。"
            : "该对象照片此前已解锁。"
          : "演示支付成功：已解锁该合拍对象照片。",
      });
    }

    if (body.action === "add_match_slot") {
      const result = await addMatchSlot(user.id);
      return NextResponse.json({
        ok: true,
        paymentMode: PAYMENT_MODE,
        paymentLabel: PAYMENT_LABEL,
        action: body.action,
        alreadyCovered: result.alreadyCovered,
        extraMatchSlots: result.status.extraMatchSlots,
        status: result.status,
        notice: result.alreadyCovered
          ? "已由保障包/永久会员覆盖。"
          : "演示支付成功：已增加 1 个合拍对象名额。",
      });
    }

    return NextResponse.json({ error: "无效请求" }, { status: 400 });
  } catch (error) {
    console.error("[match/billing] POST", error);
    return NextResponse.json({ error: "支付失败" }, { status: 500 });
  }
}
