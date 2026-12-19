import { NextRequest, NextResponse } from "next/server";
import { getDbPool, ensureHa2Schema } from "@/lib/db";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const currentUser = await resolveHa2UserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    const user = await ensureHa2UserPersisted(currentUser);
    const body = (await request.json().catch(() => null)) as
      | { entry_key?: unknown; mode?: unknown; style?: unknown }
      | null;
    const entryKey =
      typeof body?.entry_key === "string" && body.entry_key.trim()
        ? body.entry_key.trim().slice(0, 64)
        : null;
    const mode =
      body?.mode === "skipped" ? "skipped" : body?.mode === "chat" ? "chat" : null;
    const style =
      body?.style === "direct"
        ? "direct"
        : body?.style === "flexible"
          ? "flexible"
          : null;

    const pool = getDbPool();
    const result = await pool.query(
      `UPDATE ha2_users
       SET profile = COALESCE(profile, '{}'::jsonb)
           || jsonb_build_object(
                'onboarding_v11_completed_at',
                COALESCE(NULLIF(profile->>'onboarding_v11_completed_at', ''), $2::text)
              )
           || CASE
                WHEN $3::text IS NULL THEN '{}'::jsonb
                ELSE jsonb_build_object('onboarding_v11_entry_key', $3::text)
              END
           || CASE
                WHEN $4::text IS NULL THEN '{}'::jsonb
                ELSE jsonb_build_object('onboarding_v11_mode', $4::text)
              END
           || CASE
                WHEN $5::text IS NULL THEN '{}'::jsonb
                ELSE jsonb_build_object('onboarding_v11_style', $5::text)
              END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, email, nickname, age, gender, profile`,
      [user.id, new Date().toISOString(), entryKey, mode, style],
    );
    const row = result.rows[0];
    if (!row) {
      return NextResponse.json({ error: "用户不存在" }, { status: 404 });
    }
    return NextResponse.json({
      ok: true,
      user: {
        id: String(row.id),
        email: String(row.email),
        nickname: row.nickname ? String(row.nickname) : null,
        age: typeof row.age === "number" ? row.age : row.age == null ? null : Number(row.age),
        gender: row.gender ? String(row.gender) : null,
        profile: (row.profile as Record<string, unknown> | null) ?? null,
      },
    });
  } catch (error) {
    console.error("[onboarding/complete POST]", error);
    return NextResponse.json({ error: "保存引导完成状态失败" }, { status: 500 });
  }
}
