import { randomUUID } from "crypto";
import { getDbPool, ensureHa2Schema } from "@/lib/db";

/** Stable ids so demo 111 always lands on the same 心动 partner. */
export const HA2_DEMO_USER_ID = "ha2-demo-111";
export const HA2_DEMO_CRUSH_ID = "ha2-demo-crush-111-linqing";
export const HA2_DEMO_CANDIDATE_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

export const HA2_DEMO_PARTNER = {
  id: HA2_DEMO_CANDIDATE_ID,
  nickname: "林清",
  age: 29,
  bio: "喜欢阅读和旅行，希望找到一个能一起探索世界的人",
  occupation: "编辑",
  city: "上海",
} as const;

/**
 * Ensure demo user `ha2-demo-111` (login 111@111) has a mutual crush + starter thread.
 *
 * Honest product note: this is **ha2 local** `ha2_crushes.status=mutual`, not FastAPI
 * `matches.status=heartbeat` / `/api/v1/heartbeat/*`. LLM never flips the status.
 */
export async function ensureDemoMutualCrush(userId: string): Promise<{
  seeded: boolean;
  crushId: string | null;
}> {
  if (userId !== HA2_DEMO_USER_ID) {
    return { seeded: false, crushId: null };
  }

  await ensureHa2Schema();
  const pool = getDbPool();

  // User row must exist (FK). Soft-create if missing.
  await pool.query(
    `INSERT INTO ha2_users (id, email, password_hash, nickname, age, gender, profile)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
     ON CONFLICT (id) DO NOTHING`,
    [
      HA2_DEMO_USER_ID,
      "111@111",
      "seed:not-for-login",
      "演示用户",
      28,
      "female",
      JSON.stringify({ demo: true }),
    ],
  );

  const existing = await pool.query(
    `SELECT id, status FROM ha2_crushes WHERE id = $1 OR (user_id = $2 AND candidate_id = $3) LIMIT 1`,
    [HA2_DEMO_CRUSH_ID, HA2_DEMO_USER_ID, HA2_DEMO_CANDIDATE_ID],
  );

  // 成功结束 / 一方退出 sets status=closed. Do not put the demo back into 心动.
  if (existing.rows[0]?.status === "closed") {
    return { seeded: false, crushId: existing.rows[0].id as string };
  }

  // Only one 心动对象: demote any other mutual crushes for this user.
  await pool.query(
    `UPDATE ha2_crushes
     SET status = 'interested', updated_at = NOW()
     WHERE user_id = $1
       AND status = 'mutual'
       AND candidate_id <> $2`,
    [HA2_DEMO_USER_ID, HA2_DEMO_CANDIDATE_ID],
  );

  let crushId = existing.rows[0]?.id as string | undefined;
  if (!crushId) {
    crushId = HA2_DEMO_CRUSH_ID;
    await pool.query(
      `INSERT INTO ha2_crushes (id, user_id, candidate_id, candidate_snapshot, status)
       VALUES ($1, $2, $3, $4::jsonb, 'mutual')
       ON CONFLICT (user_id, candidate_id) DO UPDATE
         SET status = 'mutual',
             candidate_snapshot = EXCLUDED.candidate_snapshot,
             updated_at = NOW()
       RETURNING id`,
      [
        crushId,
        HA2_DEMO_USER_ID,
        HA2_DEMO_CANDIDATE_ID,
        JSON.stringify(HA2_DEMO_PARTNER),
      ],
    );
  } else if (existing.rows[0]?.status !== "mutual") {
    await pool.query(
      `UPDATE ha2_crushes SET status = 'mutual', updated_at = NOW() WHERE id = $1`,
      [crushId],
    );
  }

  const msgCount = await pool.query(
    `SELECT COUNT(*)::int AS n FROM ha2_crush_conversations WHERE crush_id = $1`,
    [crushId],
  );
  if ((msgCount.rows[0]?.n ?? 0) === 0) {
    const opener =
      "你好呀，合拍里看到你也喜欢阅读。周末有空的话，想聊聊你最近在看的书吗？";
    await pool.query(
      `INSERT INTO ha2_crush_conversations (id, crush_id, role, content)
       VALUES ($1, $2, 'partner', $3)`,
      [randomUUID(), crushId, opener],
    );
  }

  return { seeded: true, crushId };
}
