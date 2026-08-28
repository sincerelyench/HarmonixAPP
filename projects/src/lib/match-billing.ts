/** ha2 match monetization: A guarantee_3y / B per_action / C lifetime (demo pay). */

import { getDbPool, ensureHa2Schema } from "@/lib/db";

export const PAYMENT_MODE = "demo" as const;
export const PAYMENT_LABEL = "演示支付";

export const PRICE = {
  guarantee_3y: Number(process.env.HA2_PLAN_GUARANTEE_YUAN || "2000"),
  lifetime: Number(process.env.HA2_PLAN_LIFETIME_YUAN || "500"),
  per_action: Number(process.env.HA2_PER_ACTION_YUAN || "10"),
} as const;

export type PlanCode = "guarantee_3y" | "lifetime";
export type ActionCode = "unlock_photo" | "add_match_slot";

export type BillingPlanInfo = {
  code: PlanCode | "per_action";
  priceYuan: number;
  title: string;
  subtitle: string;
  refundPromise: boolean;
  coversMatchUse: boolean;
};

export const PLAN_CATALOG: BillingPlanInfo[] = [
  {
    code: "guarantee_3y",
    priceYuan: PRICE.guarantee_3y,
    title: "三年保障包",
    subtitle:
      "一次付费，覆盖合拍看照片 / 看对象 / 增加对象；满三年仍未婚可申请全额退款（演示：待人工退款）。",
    refundPromise: true,
    coversMatchUse: true,
  },
  {
    code: "lifetime",
    priceYuan: PRICE.lifetime,
    title: "永久会员",
    subtitle:
      "一次付费，长期覆盖合拍看照片 / 看对象 / 增加对象。无退款承诺（不同于三年保障包）。",
    refundPromise: false,
    coversMatchUse: true,
  },
  {
    code: "per_action",
    priceYuan: PRICE.per_action,
    title: "按次付费",
    subtitle: "每次 ¥10：解锁一位合拍对象照片，或增加一位合拍对象。有保障包/永久会员时无需按次。",
    refundPromise: false,
    coversMatchUse: false,
  },
];

export type BillingStatus = {
  currency: "CNY";
  paymentMode: typeof PAYMENT_MODE;
  paymentLabel: typeof PAYMENT_LABEL;
  perActionPriceYuan: number;
  hasActiveCoverage: boolean;
  activePlan: PlanCode | null;
  activePlanTitle: string | null;
  refundPromise: boolean;
  refundStatus: string;
  startedAt: string | null;
  expiresAt: string | null;
  unlockedCandidateIds: string[];
  extraMatchSlots: number;
  notice: string;
};

function titleFor(plan: PlanCode | null): string | null {
  if (!plan) return null;
  return PLAN_CATALOG.find((p) => p.code === plan)?.title ?? plan;
}

export async function getBillingStatus(userId: string): Promise<BillingStatus> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const mem = await pool.query<{
    plan_code: PlanCode;
    refund_promise: boolean;
    refund_status: string;
    started_at: Date;
    expires_at: Date | null;
  }>(
    `SELECT plan_code, refund_promise, refund_status, started_at, expires_at
     FROM ha2_match_memberships
     WHERE user_id = $1
     ORDER BY started_at DESC`,
    [userId],
  );

  const now = Date.now();
  let active: (typeof mem.rows)[0] | null = null;
  const lifetime = mem.rows.find((r) => r.plan_code === "lifetime");
  if (lifetime) active = lifetime;
  else {
    active =
      mem.rows.find((r) => {
        if (r.plan_code !== "guarantee_3y") return false;
        if (!r.expires_at) return true;
        return new Date(r.expires_at).getTime() > now;
      }) ?? null;
  }

  const unlocks = await pool.query<{ candidate_id: string }>(
    `SELECT candidate_id FROM ha2_photo_unlocks WHERE user_id = $1`,
    [userId],
  );
  const slots = await pool.query<{ n: string }>(
    `SELECT COALESCE(SUM(slots_added), 0)::text AS n FROM ha2_match_slot_purchases WHERE user_id = $1`,
    [userId],
  );

  const extraMatchSlots = Number(slots.rows[0]?.n || 0);
  const unlockedCandidateIds = unlocks.rows.map((r) => r.candidate_id);

  if (!active) {
    return {
      currency: "CNY",
      paymentMode: PAYMENT_MODE,
      paymentLabel: PAYMENT_LABEL,
      perActionPriceYuan: PRICE.per_action,
      hasActiveCoverage: false,
      activePlan: null,
      activePlanTitle: null,
      refundPromise: false,
      refundStatus: "none",
      startedAt: null,
      expiresAt: null,
      unlockedCandidateIds,
      extraMatchSlots,
      notice: "当前为按次模式：看照片 / 增加合拍对象每次 ¥10（演示支付）。",
    };
  }

  return {
    currency: "CNY",
    paymentMode: PAYMENT_MODE,
    paymentLabel: PAYMENT_LABEL,
    perActionPriceYuan: PRICE.per_action,
    hasActiveCoverage: true,
    activePlan: active.plan_code,
    activePlanTitle: titleFor(active.plan_code),
    refundPromise: Boolean(active.refund_promise),
    refundStatus: active.refund_status,
    startedAt: active.started_at.toISOString(),
    expiresAt: active.expires_at ? active.expires_at.toISOString() : null,
    unlockedCandidateIds,
    extraMatchSlots,
    notice:
      active.plan_code === "guarantee_3y"
        ? "三年保障包生效中：合拍看照片/增加对象已覆盖。"
        : "永久会员生效中：合拍看照片/增加对象已覆盖（无退款承诺）。",
  };
}

export async function purchasePlan(userId: string, planCode: PlanCode): Promise<BillingStatus> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const status = await getBillingStatus(userId);
  if (status.activePlan === "lifetime") return status;
  if (status.activePlan === planCode && status.hasActiveCoverage) return status;

  const meta = PLAN_CATALOG.find((p) => p.code === planCode);
  if (!meta || planCode === ("per_action" as PlanCode)) {
    throw new Error("INVALID_PLAN");
  }
  const started = new Date();
  const expires =
    planCode === "guarantee_3y"
      ? new Date(started.getTime() + 365 * 3 * 24 * 3600 * 1000)
      : null;
  await pool.query(
    `INSERT INTO ha2_match_memberships
      (user_id, plan_code, price_yuan, payment_mode, started_at, expires_at, refund_promise, refund_status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'none')`,
    [
      userId,
      planCode,
      meta.priceYuan,
      PAYMENT_MODE,
      started,
      expires,
      meta.refundPromise,
    ],
  );
  return getBillingStatus(userId);
}

export async function unlockPhoto(
  userId: string,
  candidateId: string,
): Promise<{ status: BillingStatus; alreadyCovered: boolean }> {
  const status = await getBillingStatus(userId);
  if (status.hasActiveCoverage || status.unlockedCandidateIds.includes(candidateId)) {
    return { status, alreadyCovered: true };
  }
  await ensureHa2Schema();
  const pool = getDbPool();
  await pool.query(
    `INSERT INTO ha2_photo_unlocks (user_id, candidate_id, price_yuan, payment_mode)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, candidate_id) DO NOTHING`,
    [userId, candidateId, PRICE.per_action, PAYMENT_MODE],
  );
  return { status: await getBillingStatus(userId), alreadyCovered: false };
}

export async function addMatchSlot(
  userId: string,
): Promise<{ status: BillingStatus; alreadyCovered: boolean }> {
  const status = await getBillingStatus(userId);
  if (status.hasActiveCoverage) {
    return { status, alreadyCovered: true };
  }
  await ensureHa2Schema();
  const pool = getDbPool();
  await pool.query(
    `INSERT INTO ha2_match_slot_purchases (user_id, slots_added, price_yuan, payment_mode)
     VALUES ($1, 1, $2, $3)`,
    [userId, PRICE.per_action, PAYMENT_MODE],
  );
  return { status: await getBillingStatus(userId), alreadyCovered: false };
}

export function isCandidatePhotoUnlocked(
  status: BillingStatus,
  candidateId: string,
): boolean {
  return status.hasActiveCoverage || status.unlockedCandidateIds.includes(candidateId);
}
