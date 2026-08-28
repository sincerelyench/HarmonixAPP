import { getDbPool, ensureHa2Schema } from "@/lib/db";

/** Configurable demo gate price (CNY). Not real WeChat Pay. */
export const PHOTO_UNLOCK_PRICE_YUAN = Number(
  process.env.HA2_PHOTO_UNLOCK_PRICE_YUAN || "9.9",
);

export const PHOTO_UNLOCK_PAYMENT_MODE = "demo" as const;

export type PhotoUnlockQuote = {
  priceYuan: number;
  currency: "CNY";
  paymentMode: typeof PHOTO_UNLOCK_PAYMENT_MODE;
  label: string;
};

export function photoUnlockQuote(): PhotoUnlockQuote {
  return {
    priceYuan: PHOTO_UNLOCK_PRICE_YUAN,
    currency: "CNY",
    paymentMode: PHOTO_UNLOCK_PAYMENT_MODE,
    label: "演示支付",
  };
}

export async function listUnlockedCandidateIds(userId: string): Promise<string[]> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const result = await pool.query<{ candidate_id: string }>(
    `SELECT candidate_id
     FROM ha2_photo_unlocks
     WHERE user_id = $1
     ORDER BY unlocked_at ASC`,
    [userId],
  );
  return result.rows.map((r) => r.candidate_id);
}

export async function isPhotoUnlocked(userId: string, candidateId: string): Promise<boolean> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const result = await pool.query(
    `SELECT 1 FROM ha2_photo_unlocks
     WHERE user_id = $1 AND candidate_id = $2
     LIMIT 1`,
    [userId, candidateId],
  );
  return (result.rowCount ?? 0) > 0;
}

/** Idempotent demo unlock after mock payment confirmation. */
export async function unlockCandidatePhoto(params: {
  userId: string;
  candidateId: string;
  priceYuan?: number;
}): Promise<{ alreadyUnlocked: boolean; unlockedAt: string }> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const price = params.priceYuan ?? PHOTO_UNLOCK_PRICE_YUAN;
  const existing = await pool.query<{ unlocked_at: Date }>(
    `SELECT unlocked_at FROM ha2_photo_unlocks
     WHERE user_id = $1 AND candidate_id = $2
     LIMIT 1`,
    [params.userId, params.candidateId],
  );
  if (existing.rows[0]) {
    return {
      alreadyUnlocked: true,
      unlockedAt: existing.rows[0].unlocked_at.toISOString(),
    };
  }
  const inserted = await pool.query<{ unlocked_at: Date }>(
    `INSERT INTO ha2_photo_unlocks (user_id, candidate_id, price_yuan, payment_mode)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, candidate_id) DO UPDATE
       SET payment_mode = EXCLUDED.payment_mode
     RETURNING unlocked_at`,
    [params.userId, params.candidateId, price, PHOTO_UNLOCK_PAYMENT_MODE],
  );
  return {
    alreadyUnlocked: false,
    unlockedAt: inserted.rows[0].unlocked_at.toISOString(),
  };
}
