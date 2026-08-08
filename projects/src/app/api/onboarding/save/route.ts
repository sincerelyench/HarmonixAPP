import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getDbPool, ensureHa2Schema } from "@/lib/db";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface ProfileInput {
  nickname?: string;
  age?: number;
  gender?: string;
}

interface SaveSessionBody {
  id?: string;
  action?: "create" | "update" | "finish" | "get";
  profile?: ProfileInput;
  // 兼容旧格式
  nickname?: string;
  age?: number;
  gender?: string;
  status?: "in_progress" | "completed";
  messages?: unknown[];
  cognitiveCards?: unknown[];
  summary?: unknown;
}

export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const pool = getDbPool();
    const currentUser = await resolveHa2UserFromRequest(request);
    const body = (await request.json()) as SaveSessionBody;

    // GET 只需要 sessionId
    if (body.action === "get") {
      const id = body.id;
      if (!id) {
        return NextResponse.json(
          { error: "缺少 sessionId" },
          { status: 400 }
        );
      }
      const result = await pool.query(
        `SELECT id, nickname, age, gender, status, messages, profile, created_at, updated_at
         FROM ha2_onboarding_sessions
         WHERE id = $1
         LIMIT 1`,
        [id],
      );
      return NextResponse.json({ session: result.rows[0] ?? null });
    }

    const profile: ProfileInput = body.profile ?? {};
    const nickname = profile.nickname ?? body.nickname;
    const age = profile.age ?? body.age;
    const gender = profile.gender ?? body.gender;

    if (!nickname || !age || !gender) {
      return NextResponse.json(
        { error: "nickname/age/gender 必填" },
        { status: 400 }
      );
    }

    const isFinish = body.action === "finish";
    const isUpdate = !!body.id || body.action === "update";

    let userId = currentUser?.id ?? null;
    if (currentUser) {
      const persisted = await ensureHa2UserPersisted(currentUser);
      userId = persisted.id;
    }

    const ageNum = Number(age);
    const updatePayload = {
      userId,
      nickname,
      age: Number.isFinite(ageNum) && ageNum > 0 ? Math.round(ageNum) : 28,
      gender,
      status: (isFinish ? "completed" : body.status ?? "in_progress") as
        | "in_progress"
        | "completed",
      messages: body.messages ?? [],
      cognitiveCards: body.cognitiveCards ?? [],
      profile: body.summary ?? null,
    };

    if (updatePayload.userId) {
      await pool.query(
        `UPDATE ha2_users
         SET nickname = COALESCE($2, nickname),
             age = COALESCE($3, age),
             gender = COALESCE($4, gender),
             profile = COALESCE($5::jsonb, profile),
             updated_at = NOW()
         WHERE id = $1`,
        [
          updatePayload.userId,
          updatePayload.nickname,
          updatePayload.age,
          updatePayload.gender,
          updatePayload.profile ? JSON.stringify(updatePayload.profile) : null,
        ],
      );
    }

    if (isUpdate && body.id) {
      await pool.query(
        `UPDATE ha2_onboarding_sessions
         SET user_id = COALESCE($2, user_id),
             nickname = $3,
             age = $4,
             gender = $5,
             status = $6,
             messages = $7::jsonb,
             cognitive_cards = $8::jsonb,
             profile = $9::jsonb,
             updated_at = NOW()
         WHERE id = $1`,
        [
          body.id,
          updatePayload.userId,
          updatePayload.nickname,
          updatePayload.age,
          updatePayload.gender,
          updatePayload.status,
          JSON.stringify(updatePayload.messages),
          JSON.stringify(updatePayload.cognitiveCards),
          JSON.stringify(updatePayload.profile),
        ],
      );
      return NextResponse.json({ id: body.id });
    }

    // 新建
    const sessionId = randomUUID();
    await pool.query(
      `INSERT INTO ha2_onboarding_sessions
        (id, user_id, nickname, age, gender, status, messages, cognitive_cards, profile)
       VALUES
        ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb)`,
      [
        sessionId,
        updatePayload.userId,
        updatePayload.nickname,
        updatePayload.age,
        updatePayload.gender,
        updatePayload.status,
        JSON.stringify(updatePayload.messages),
        JSON.stringify(updatePayload.cognitiveCards),
        JSON.stringify(updatePayload.profile),
      ],
    );
    return NextResponse.json({ id: sessionId });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const pool = getDbPool();
    const currentUser = await resolveHa2UserFromRequest(request);
    const id = request.nextUrl.searchParams.get("id");
    if (!id) {
      const result = currentUser
        ? await pool.query(
            `SELECT id, nickname, age, gender, status, created_at, updated_at
             FROM ha2_onboarding_sessions
             WHERE user_id = $1
             ORDER BY created_at DESC
             LIMIT 20`,
            [currentUser.id],
          )
        : await pool.query(
            `SELECT id, nickname, age, gender, status, created_at, updated_at
             FROM ha2_onboarding_sessions
             ORDER BY created_at DESC
             LIMIT 20`,
          );
      return NextResponse.json({ sessions: result.rows });
    }

    const result = await pool.query(
      `SELECT id, user_id, nickname, age, gender, status, messages, cognitive_cards, profile, created_at, updated_at
       FROM ha2_onboarding_sessions
       WHERE id = $1
       LIMIT 1`,
      [id],
    );
    return NextResponse.json({ session: result.rows[0] ?? null });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
