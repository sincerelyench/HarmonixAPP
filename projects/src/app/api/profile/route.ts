import { NextRequest, NextResponse } from "next/server";
import { getDbPool, ensureHa2Schema } from "@/lib/db";
import {
  ensureHa2UserPersisted,
  resolveHa2UserFromRequest,
  type Ha2User,
} from "@/lib/ha2-auth";
import { composePersonalityPortrait, type PortraitMessage, type PortraitSummary } from "@/lib/personality-portrait";
import { composeUnderstandingParagraph } from "@/lib/understanding-paragraph";
import { getStoredProfileFields } from "@/lib/profile-field-db";
import type { FieldState } from "@/lib/profile-fields";
import { loadMemoryItems } from "@/lib/connector-server";
import { normalizeCityName } from "@/lib/city";

function asPortraitSummary(raw: unknown): PortraitSummary | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const self = record.self && typeof record.self === "object" && !Array.isArray(record.self)
    ? (record.self as PortraitSummary["self"])
    : undefined;
  const ideal = record.ideal && typeof record.ideal === "object" && !Array.isArray(record.ideal)
    ? (record.ideal as PortraitSummary["ideal"])
    : undefined;
  if (!self && !ideal) return null;
  return { self, ideal };
}

function preferSentence(left: unknown, right: unknown): string | undefined {
  const a = typeof left === "string" ? left.trim() : "";
  const b = typeof right === "string" ? right.trim() : "";
  if (b.length > a.length) return b;
  return a || undefined;
}

function mergePortraitSummary(sessionProfile: unknown, userProfile: unknown): PortraitSummary | null {
  const session = asPortraitSummary(sessionProfile);
  const stored = asPortraitSummary(userProfile);
  if (!session && !stored) return null;
  const growth = [
    ...(session?.self?.growthPoints ?? []),
    ...(stored?.self?.growthPoints ?? []),
  ].filter((item): item is string => typeof item === "string" && item.trim().length >= 6);
  return {
    self: {
      relationship: preferSentence(session?.self?.relationship, stored?.self?.relationship),
      coreIssue: preferSentence(session?.self?.coreIssue, stored?.self?.coreIssue),
      growthPoints: [...new Set(growth.map((item) => item.trim()))],
    },
    ideal: {
      description: preferSentence(session?.ideal?.description, stored?.ideal?.description),
      personality: preferSentence(session?.ideal?.personality, stored?.ideal?.personality),
      values: preferSentence(session?.ideal?.values, stored?.ideal?.values),
    },
  };
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function normalizeAge(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
}

function asProfileObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

async function updateUserProfile(request: NextRequest) {
  await ensureHa2Schema();
  const pool = getDbPool();
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ error: "请求体无效" }, { status: 400 });
  }

  const currentUser = await resolveHa2UserFromRequest(request);
  const requestedId = typeof body.userId === "string" ? body.userId : null;
  // Prefer authenticated session user; ignore spoofed userId from other accounts.
  let targetUserId = currentUser?.id ?? requestedId;
  if (currentUser && requestedId && requestedId !== currentUser.id) {
    targetUserId = currentUser.id;
  }

  if (!targetUserId) {
    return NextResponse.json({ error: "缺少 userId" }, { status: 400 });
  }

  const nickname = typeof body.nickname === "string" ? body.nickname.trim() || null : null;
  const age = normalizeAge(body.age);
  const gender = typeof body.gender === "string" ? body.gender : null;
  const nested = asProfileObject(body.profile);
  const profile = nested ?? (asProfileObject(body) ? (() => {
    const { userId: _u, nickname: _n, age: _a, gender: _g, ...rest } = body;
    return Object.keys(rest).length > 0 ? rest : null;
  })() : null);
  if (profile && "authenticity" in profile) {
    delete profile.authenticity;
  }
  if (profile && "city" in profile) {
    const city = normalizeCityName(profile.city);
    if (!city) {
      return NextResponse.json({ error: "请选择常住城市" }, { status: 400 });
    }
    profile.city = city;
  }
  const profileJson =
    profile && Object.keys(profile).length > 0 ? JSON.stringify(profile) : null;

  if (currentUser && currentUser.id === targetUserId) {
    const persisted = await ensureHa2UserPersisted(currentUser);
    targetUserId = persisted.id;
  }

  const result = await pool.query(
    `UPDATE ha2_users
     SET nickname = COALESCE($2, nickname),
         age = COALESCE($3, age),
         gender = COALESCE($4, gender),
         profile = COALESCE(profile, '{}'::jsonb) || COALESCE($5::jsonb, '{}'::jsonb),
         updated_at = NOW()
     WHERE id = $1
     RETURNING id, email, nickname, age, gender, profile, created_at, updated_at`,
    [targetUserId, nickname, age, gender, profileJson],
  );
  const user = result.rows[0];
  if (!user) {
    return NextResponse.json({ error: "用户不存在" }, { status: 404 });
  }

  return NextResponse.json({ user });
}

export async function GET(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const pool = getDbPool();
    const { searchParams } = new URL(request.url);
    const currentUser = await resolveHa2UserFromRequest(request);
    const userId = searchParams.get("userId") ?? currentUser?.id;

    if (!userId) {
      return NextResponse.json({ error: "缺少 userId" }, { status: 400 });
    }

    if (currentUser && currentUser.id === userId) {
      await ensureHa2UserPersisted(currentUser);
    }

    const result = await pool.query(
      `SELECT id, email, nickname, age, gender, profile, created_at, updated_at
       FROM ha2_users
       WHERE id = $1
       LIMIT 1`,
      [userId],
    );
    const user = result.rows[0];
    if (!user) {
      // Still return demo session shape so clients don't break before first save.
      if (currentUser && currentUser.id === userId) {
        return NextResponse.json({ user: currentUser });
      }
      return NextResponse.json({ error: "用户不存在" }, { status: 404 });
    }

    const session = await pool.query(
      `SELECT messages, profile
       FROM ha2_onboarding_sessions
       WHERE user_id = $1
       ORDER BY updated_at DESC
       LIMIT 1`,
      [user.id],
    );
    const threads = await pool.query(
      `SELECT mode, messages
       FROM ha2_ai_threads
       WHERE user_id = $1 AND mode = ANY($2::text[])`,
      [user.id, ["archive", "companion"]],
    );
    const row = session.rows[0] as { messages?: unknown; profile?: unknown } | undefined;
    const archiveMessages: PortraitMessage[] = [];
    if (Array.isArray(row?.messages)) archiveMessages.push(...(row.messages as PortraitMessage[]));
    const companionMessages: PortraitMessage[] = [];
    for (const thread of threads.rows as { mode?: string; messages?: unknown }[]) {
      if (!Array.isArray(thread.messages)) continue;
      const bucket = thread.mode === "companion" ? companionMessages : archiveMessages;
      bucket.push(...(thread.messages as PortraitMessage[]));
    }
    const portrait = composePersonalityPortrait(
      archiveMessages,
      mergePortraitSummary(row?.profile, user.profile),
      companionMessages,
    );
    const fields: Record<string, FieldState> = await getStoredProfileFields(user.id).catch(
      () => ({}),
    );
    const memories = await loadMemoryItems(pool, user.id, 40).catch(() => []);
    const userLines = [...archiveMessages, ...companionMessages]
      .filter((message) => (message.role ?? "").toLowerCase() === "user")
      .map((message) => (message.content ?? "").trim())
      .filter(Boolean);
    const extra =
      user.profile && typeof user.profile === "object" && !Array.isArray(user.profile)
        ? (user.profile as Record<string, unknown>)
        : {};
    const fieldAge = fields.age?.value;
    const understandingParagraph = composeUnderstandingParagraph({
      nickname: typeof user.nickname === "string" ? user.nickname : null,
      age:
        typeof user.age === "number" && user.age > 0
          ? user.age
          : typeof fieldAge === "number"
            ? fieldAge
            : null,
      city: typeof extra.city === "string" ? extra.city : typeof fields.city?.value === "string" ? fields.city.value : null,
      fields,
      memories,
      userLines,
    });
    const nextProfile = {
      ...extra,
      ...(portrait ? { personalityPortrait: portrait } : {}),
      understandingParagraph,
    };
    user.profile = nextProfile;
    await pool.query(
      `UPDATE ha2_users
       SET profile = COALESCE(profile, '{}'::jsonb) || $2::jsonb,
           updated_at = NOW()
       WHERE id = $1`,
      [
        user.id,
        JSON.stringify({
          ...(portrait ? { personalityPortrait: portrait } : {}),
          understandingParagraph,
        }),
      ],
    );

    return NextResponse.json({ user });
  } catch (error) {
    console.error("[profile] GET error:", error);
    return NextResponse.json({ error: "获取用户信息失败" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    return await updateUserProfile(request);
  } catch (error) {
    console.error("[profile] PUT error:", error);
    const detail = error instanceof Error ? error.message : "未知错误";
    return NextResponse.json(
      { error: "更新用户信息失败", detail: detail.slice(0, 200) },
      { status: 500 },
    );
  }
}

/** WeChat mini program clients are more reliable with POST than PUT for JSON bodies. */
export async function POST(request: NextRequest) {
  try {
    return await updateUserProfile(request);
  } catch (error) {
    console.error("[profile] POST error:", error);
    const detail = error instanceof Error ? error.message : "未知错误";
    return NextResponse.json(
      { error: "更新用户信息失败", detail: detail.slice(0, 200) },
      { status: 500 },
    );
  }
}
