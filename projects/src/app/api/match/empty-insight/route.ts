import { NextRequest, NextResponse } from "next/server";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { ensureHa2Schema, getDbPool } from "@/lib/db";
import { getMatchPreferences } from "@/lib/match-user-state";
import {
  buildMatchEmptyInsight,
  emptyInsightPayload,
  type EmptyInsightPoolPerson,
} from "@/lib/match-empty-insight";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function asNum(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.round(n) : null;
}

function asStr(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s || null;
}

function asList(v: unknown): string[] {
  if (Array.isArray(v)) {
    return v.map((x) => String(x).trim()).filter(Boolean);
  }
  if (typeof v === "string") {
    return v
      .replace(/，/g, ",")
      .replace(/、/g, ",")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function traitBlobFromProfile(profile: Record<string, unknown> | null): string {
  if (!profile) return "";
  const bits: string[] = [];
  const walk = (node: unknown) => {
    if (node == null) return;
    if (typeof node === "string") {
      bits.push(node);
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (typeof node === "object") {
      for (const v of Object.values(node as Record<string, unknown>)) walk(v);
    }
  };
  walk(profile.self);
  walk(profile.ideal);
  walk(profile.personalityPortrait);
  walk(profile.plan);
  return bits.join(" ");
}

function archiveComplete(profile: Record<string, unknown> | null): boolean {
  if (!profile) return false;
  const self = profile.self;
  const ideal = profile.ideal;
  const hasSelf =
    self != null &&
    typeof self === "object" &&
    Object.values(self as Record<string, unknown>).some(
      (v) => v != null && String(v).trim() !== "",
    );
  const hasIdeal =
    ideal != null &&
    typeof ideal === "object" &&
    Object.values(ideal as Record<string, unknown>).some(
      (v) => v != null && String(v).trim() !== "",
    );
  return Boolean(hasSelf && hasIdeal);
}

function seekingFromPrefs(
  prefs: Record<string, unknown> | null,
): EmptyInsightPoolPerson["seeking"] {
  if (!prefs) return null;
  const gender = asStr(prefs.preferredGender ?? prefs.preferred_gender);
  const seeking = {
    minAge: asNum(prefs.minAge ?? prefs.min_age),
    maxAge: asNum(prefs.maxAge ?? prefs.max_age),
    preferredGender:
      gender === "male" || gender === "female" || gender === "any"
        ? gender
        : null,
    preferredLocations: asList(
      prefs.preferredLocations ?? prefs.preferred_locations,
    ),
    dealbreakers: asList(prefs.dealbreakers),
    priorityTags: asList(prefs.priorityTags ?? prefs.priority_tags),
  };
  const hasAny =
    seeking.minAge != null ||
    seeking.maxAge != null ||
    seeking.preferredGender != null ||
    seeking.preferredLocations.length > 0 ||
    seeking.dealbreakers.length > 0 ||
    seeking.priorityTags.length > 0;
  return hasAny ? seeking : null;
}

/**
 * Empty-state insight for 合拍: fits-you count + reverse gap summaries.
 * Deterministic; does not invent names; LLM does not rank.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await resolveHa2UserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }
    await ensureHa2UserPersisted(user).catch(() => user);
    await ensureHa2Schema();
    const pool = getDbPool();

    const prefs = await getMatchPreferences(user.id).catch(() => null);

    const meRes = await pool.query<{
      age: number | null;
      gender: string | null;
      profile: Record<string, unknown> | null;
    }>(`SELECT age, gender, profile FROM ha2_users WHERE id = $1 LIMIT 1`, [
      user.id,
    ]);
    const me = meRes.rows[0];
    const myProfile = me?.profile || null;

    const peerRows = await pool.query<{
      id: string;
      age: number | null;
      gender: string | null;
      profile: Record<string, unknown> | null;
    }>(
      `SELECT id, age, gender, profile FROM ha2_users
       WHERE id <> $1 AND profile IS NOT NULL AND profile::text <> '{}'
         AND lower(email) NOT LIKE '%@guest.ha2.local'
       ORDER BY updated_at DESC
       LIMIT 80`,
      [user.id],
    );

    const poolPeople: EmptyInsightPoolPerson[] = peerRows.rows.map((row) => {
      const p = row.profile || {};
      const seekingRaw =
        p.match_preferences && typeof p.match_preferences === "object"
          ? (p.match_preferences as Record<string, unknown>)
          : null;
      return {
        id: row.id,
        age: row.age ?? asNum(p.age),
        gender: asStr(row.gender) || asStr(p.gender),
        location: asStr(p.city) || asStr(p.location),
        traitBlob: traitBlobFromProfile(p),
        seeking: seekingFromPrefs(seekingRaw),
      };
    });

    const insight = buildMatchEmptyInsight({
      pool: poolPeople,
      prefs,
      viewer: {
        age: me?.age ?? asNum(myProfile?.age),
        gender:
          asStr(me?.gender) || asStr(myProfile?.gender) || asStr(user.gender),
        location: asStr(myProfile?.city) || asStr(myProfile?.location),
        traitBlob: traitBlobFromProfile(myProfile),
        archiveComplete: archiveComplete(myProfile),
      },
    });

    return NextResponse.json({
      user_id: user.id,
      ...emptyInsightPayload(insight),
      pool_size: poolPeople.length,
      notice:
        "合拍空状态洞察：确定性偏好过滤 + 对方偏好反推；名单不返回；LLM 不打分。",
    });
  } catch (error) {
    console.error("[match/empty-insight]", error);
    return NextResponse.json({ error: "加载空状态说明失败" }, { status: 500 });
  }
}
