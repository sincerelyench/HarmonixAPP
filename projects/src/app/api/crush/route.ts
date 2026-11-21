import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getDbPool, ensureHa2Schema } from "@/lib/db";
import { ensureDemoMutualCrush } from "@/lib/ha2-crush-seed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MOCK_CANDIDATES: Record<string, { id: string; nickname: string; age: number; bio: string }> = {
  "a1b2c3d4-e5f6-7890-abcd-ef1234567890": {
    id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    nickname: "林清",
    age: 29,
    bio: "喜欢阅读和旅行，希望找到一个能一起探索世界的人",
  },
  "b2c3d4e5-f6a7-8901-bcde-f12345678901": {
    id: "b2c3d4e5-f6a7-8901-bcde-f12345678901",
    nickname: "苏然",
    age: 31,
    bio: "设计师，热爱艺术和生活美学",
  },
  "c3d4e5f6-a7b8-9012-cdef-123456789012": {
    id: "c3d4e5f6-a7b8-9012-cdef-123456789012",
    nickname: "陈悦",
    age: 27,
    bio: "医生，工作忙碌但渴望真诚的陪伴",
  },
};

export async function GET(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const pool = getDbPool();
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "缺少 userId" }, { status: 400 });
    }

    // Demo 111: ensure mutual crush exists before listing (idempotent).
    await ensureDemoMutualCrush(userId).catch((err) => {
      console.warn("[crush] ensureDemoMutualCrush:", err);
    });

    const result = await pool.query(
      `SELECT id, user_id, candidate_id, candidate_snapshot, status, created_at
       FROM ha2_crushes
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId],
    );

    // Product: only one 心动对象 — keep a single mutual; demote older mutuals.
    const mutualRows = result.rows.filter((r) => r.status === "mutual");
    if (mutualRows.length > 1) {
      const keepId = mutualRows[0].id;
      await pool.query(
        `UPDATE ha2_crushes
         SET status = 'interested', updated_at = NOW()
         WHERE user_id = $1 AND status = 'mutual' AND id <> $2`,
        [userId, keepId],
      );
      for (const row of result.rows) {
        if (row.status === "mutual" && row.id !== keepId) {
          row.status = "interested";
        }
      }
    }

    const crushes = result.rows.map((row) => ({
      id: row.id,
      match_id: row.id,
      user_id: row.user_id,
      status: row.status,
      candidate: row.candidate_snapshot,
      created_at: row.created_at,
    }));
    return NextResponse.json({
      crushes,
      /** ha2 local mutual path — not FastAPI /heartbeat */
      source: "ha2_local_crush",
      /** At most one mutual crush is the active 心动对象 */
      single_heartbeat: true,
    });
  } catch (error) {
    console.error("[crush] GET error:", error);
    return NextResponse.json({ error: "获取心动列表失败" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const pool = getDbPool();
    const body = await request.json();
    const { userId, candidateId, action } = body as {
      userId: string;
      candidateId?: string;
      action: "interested" | "pass" | "end";
      reason?: "success" | "exit";
    };

    if (!userId || (action !== "end" && !candidateId)) {
      return NextResponse.json({ error: "缺少参数" }, { status: 400 });
    }

    if (action === "interested") {
      if (!candidateId) {
        return NextResponse.json({ error: "缺少参数" }, { status: 400 });
      }
      const candidate = MOCK_CANDIDATES[candidateId] ?? {
        id: candidateId,
        nickname: "候选人",
        age: 28,
        bio: "这是一个模拟的心动记录",
      };
      const existing = await pool.query(
        `SELECT id, user_id, candidate_id, candidate_snapshot, status, created_at
         FROM ha2_crushes
         WHERE user_id = $1 AND candidate_id = $2
         LIMIT 1`,
        [userId, candidateId],
      );
      const row = existing.rows[0];
      if (row) {
        return NextResponse.json({
          crush: {
            id: row.id,
            match_id: row.id,
            user_id: row.user_id,
            status: row.status,
            candidate: row.candidate_snapshot,
            created_at: row.created_at,
          },
          isMutual: row.status === "mutual",
          source: "ha2_local_crush",
        });
      }

      // iOS parity: express interest → pending "interested" (已表达), not instant mutual.
      // Demo mutual (林清) is seeded separately for 心动 tab.
      const crushId = randomUUID();
      const inserted = await pool.query(
        `INSERT INTO ha2_crushes (id, user_id, candidate_id, candidate_snapshot, status)
         VALUES ($1, $2, $3, $4::jsonb, 'interested')
         RETURNING id, user_id, candidate_snapshot, status, created_at`,
        [crushId, userId, candidateId, JSON.stringify(candidate)],
      );
      const created = inserted.rows[0];
      return NextResponse.json({
        crush: {
          id: created.id,
          match_id: created.id,
          user_id: created.user_id,
          status: created.status,
          candidate: created.candidate_snapshot,
          created_at: created.created_at,
        },
        isMutual: false,
        source: "ha2_local_crush",
      });
    } else if (action === "end") {
      const reason = body.reason === "success" || body.reason === "exit" ? body.reason : "";
      if (!reason) {
        return NextResponse.json(
          { error: "结束原因无效，只能是成功结束或一方退出" },
          { status: 400 },
        );
      }
      const updated = await pool.query(
        `UPDATE ha2_crushes
         SET status = 'closed', close_reason = $2, updated_at = NOW()
         WHERE user_id = $1 AND status = 'mutual'
         RETURNING id, status, close_reason`,
        [userId, reason],
      );
      if (!updated.rows[0]) {
        return NextResponse.json({ error: "当前没有进行中的心动" }, { status: 400 });
      }
      return NextResponse.json({
        status: "closed",
        close_reason: reason,
        harmony_tab_visible: true,
        crush_id: updated.rows[0].id,
        source: "ha2_local_crush",
      });
    } else if (action === "pass") {
      if (!candidateId) {
        return NextResponse.json({ error: "缺少参数" }, { status: 400 });
      }
      const existing = await pool.query(
        `SELECT id, status FROM ha2_crushes
         WHERE user_id = $1 AND candidate_id = $2
         LIMIT 1`,
        [userId, candidateId],
      );
      if (existing.rows[0]) {
        await pool.query(
          `UPDATE ha2_crushes SET status = 'pass', updated_at = NOW() WHERE id = $1`,
          [existing.rows[0].id],
        );
        return NextResponse.json({
          success: true,
          status: "pass",
          source: "ha2_local_crush",
        });
      }
      const candidate = MOCK_CANDIDATES[candidateId] ?? {
        id: candidateId,
        nickname: "候选人",
        age: 28,
        bio: "",
      };
      const crushId = randomUUID();
      await pool.query(
        `INSERT INTO ha2_crushes (id, user_id, candidate_id, candidate_snapshot, status)
         VALUES ($1, $2, $3, $4::jsonb, 'pass')
         ON CONFLICT (user_id, candidate_id) DO UPDATE
           SET status = 'pass', updated_at = NOW()`,
        [crushId, userId, candidateId, JSON.stringify(candidate)],
      );
      return NextResponse.json({
        success: true,
        status: "pass",
        source: "ha2_local_crush",
      });
    } else {
      return NextResponse.json({ error: "不支持的 action" }, { status: 400 });
    }
  } catch (error) {
    console.error("[crush] POST error:", error);
    return NextResponse.json({ error: "操作失败" }, { status: 500 });
  }
}
