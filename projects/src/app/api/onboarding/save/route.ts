import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getDbPool, ensureHa2Schema } from "@/lib/db";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { composePersonalityPortrait, type PortraitMessage, type PortraitSummary } from "@/lib/personality-portrait";
import { normalizeCityName } from "@/lib/city";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface ProfileInput {
  nickname?: string;
  age?: number;
  gender?: string;
  city?: string;
}

interface SaveSessionBody {
  id?: string;
  action?: "create" | "update" | "finish" | "get";
  profile?: ProfileInput;
  // 兼容旧格式
  nickname?: string;
  age?: number;
  gender?: string;
  city?: string;
  status?: "in_progress" | "completed";
  messages?: unknown[];
  cognitiveCards?: unknown[];
  summary?: unknown;
}

function storedProfile(summary: unknown, cityName: string, portrait: string | null): string | null {
  const base =
    summary && typeof summary === "object" && !Array.isArray(summary)
      ? { ...(summary as Record<string, unknown>) }
      : {};
  if (cityName) base.city = cityName;
  if (portrait) base.personalityPortrait = portrait;
  return Object.keys(base).length > 0 ? JSON.stringify(base) : null;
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
    const city = normalizeCityName(profile.city ?? body.city) ?? "";

    if (!nickname || !age || !gender) {
      return NextResponse.json(
        { error: "nickname/age/gender 必填" },
        { status: 400 }
      );
    }

    const incomingMessages = Array.isArray(body.messages) ? body.messages : [];
    const isFinish = body.action === "finish";
    // 第一次填资料必须带常住城市。已经在对话中的旧会话不因缺城市而丢掉原文。
    if (!city && incomingMessages.length === 0 && !isFinish) {
      return NextResponse.json({ error: "请填写常住城市" }, { status: 400 });
    }

    const isUpdate = !!body.id || body.action === "update" || isFinish;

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
      // Draft updates must not downgrade a completed session or wipe a saved summary.
      status: (isFinish ? "completed" : body.status ?? null) as
        | "in_progress"
        | "completed"
        | null,
      messages: incomingMessages,
      cognitiveCards: body.cognitiveCards ?? [],
      profile: body.summary ?? null,
    };

    let sessionId = body.id ?? null;
    if (!sessionId && userId && isUpdate) {
      const found = await pool.query(
        `SELECT id, messages
         FROM ha2_onboarding_sessions
         WHERE user_id = $1
         ORDER BY updated_at DESC
         LIMIT 1`,
        [userId],
      );
      if (found.rows[0]) {
        sessionId = String(found.rows[0].id);
        if (
          updatePayload.messages.length === 0 &&
          Array.isArray(found.rows[0].messages) &&
          found.rows[0].messages.length > 0
        ) {
          updatePayload.messages = found.rows[0].messages;
        }
      }
    } else if (sessionId && updatePayload.messages.length === 0) {
      const found = await pool.query(
        `SELECT messages FROM ha2_onboarding_sessions WHERE id = $1 LIMIT 1`,
        [sessionId],
      );
      if (Array.isArray(found.rows[0]?.messages) && found.rows[0].messages.length > 0) {
        updatePayload.messages = found.rows[0].messages;
      }
    }

    if (updatePayload.userId) {
      await pool.query(
        `UPDATE ha2_users
         SET nickname = COALESCE($2, nickname),
             age = COALESCE($3, age),
             gender = COALESCE($4, gender),
             profile = COALESCE(profile, '{}'::jsonb) || COALESCE($5::jsonb, '{}'::jsonb),
             updated_at = NOW()
         WHERE id = $1`,
        [
          updatePayload.userId,
          updatePayload.nickname,
          updatePayload.age,
          updatePayload.gender,
          storedProfile(
            updatePayload.profile,
            city,
            composePersonalityPortrait(
              updatePayload.messages as PortraitMessage[],
              (updatePayload.profile ?? null) as PortraitSummary | null,
            ),
          ),
        ],
      );
    }

    if (isUpdate && sessionId) {
      await pool.query(
        `UPDATE ha2_onboarding_sessions
         SET user_id = COALESCE($2, user_id),
             nickname = $3,
             age = $4,
             gender = $5,
             status = COALESCE($6, status),
             messages = CASE
               WHEN $7::jsonb = '[]'::jsonb AND jsonb_typeof(messages) = 'array' AND jsonb_array_length(messages) > 0
               THEN messages ELSE $7::jsonb END,
             cognitive_cards = CASE WHEN $8::jsonb = '[]'::jsonb AND cognitive_cards <> '[]'::jsonb
                                    THEN cognitive_cards ELSE $8::jsonb END,
             profile = COALESCE(profile, '{}'::jsonb) || COALESCE($9::jsonb, '{}'::jsonb),
             updated_at = NOW()
         WHERE id = $1`,
        [
          sessionId,
          updatePayload.userId,
          updatePayload.nickname,
          updatePayload.age,
          updatePayload.gender,
          updatePayload.status,
          JSON.stringify(updatePayload.messages),
          JSON.stringify(updatePayload.cognitiveCards),
          storedProfile(
            updatePayload.profile,
            city,
            composePersonalityPortrait(
              updatePayload.messages as PortraitMessage[],
              (updatePayload.profile ?? null) as PortraitSummary | null,
            ),
          ),
        ],
      );
      return NextResponse.json({ id: sessionId });
    }

    const createdId = randomUUID();
    await pool.query(
      `INSERT INTO ha2_onboarding_sessions
        (id, user_id, nickname, age, gender, status, messages, cognitive_cards, profile)
       VALUES
        ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb)`,
      [
        createdId,
        updatePayload.userId,
        updatePayload.nickname,
        updatePayload.age,
        updatePayload.gender,
        updatePayload.status ?? "in_progress",
        JSON.stringify(updatePayload.messages),
        JSON.stringify(updatePayload.cognitiveCards),
        storedProfile(
          updatePayload.profile,
          city,
          composePersonalityPortrait(
            updatePayload.messages as PortraitMessage[],
            (updatePayload.profile ?? null) as PortraitSummary | null,
          ),
        ),
      ],
    );
    return NextResponse.json({ id: createdId });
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
    // Profile tab only needs a count. Do not detoast messages JSON on that path.
    if (request.nextUrl.searchParams.get("count") === "1") {
      if (!currentUser) {
        return NextResponse.json({ count: 0 });
      }
      const counted = await pool.query(
        `SELECT count(*)::int AS count
         FROM ha2_onboarding_sessions
         WHERE user_id = $1`,
        [currentUser.id],
      );
      return NextResponse.json({ count: counted.rows[0]?.count ?? 0 });
    }
    const id = request.nextUrl.searchParams.get("id");
    if (request.nextUrl.searchParams.get("latest") === "1") {
      if (!currentUser) {
        return NextResponse.json({ session: null });
      }
      const result = await pool.query(
        `SELECT id, user_id, nickname, age, gender, status, messages, cognitive_cards, profile, created_at, updated_at
         FROM ha2_onboarding_sessions
         WHERE user_id = $1
         ORDER BY updated_at DESC
         LIMIT 1`,
        [currentUser.id],
      );
      return NextResponse.json({ session: result.rows[0] ?? null });
    }
    if (!id) {
      const result = currentUser
        ? await pool.query(
            `SELECT id, nickname, age, gender, status, created_at, updated_at,
                    CASE WHEN jsonb_typeof(messages) = 'array' THEN jsonb_array_length(messages) ELSE 0 END AS message_count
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
