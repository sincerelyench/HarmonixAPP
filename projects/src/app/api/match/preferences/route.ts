import { NextRequest, NextResponse } from "next/server";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import {
  getMatchPreferences,
  saveMatchPreferences,
} from "@/lib/match-user-state";
import type { MatchPreferencesState } from "@/lib/match-inbound";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function wireResponse(prefs: MatchPreferencesState) {
  return {
    min_age: prefs.minAge,
    max_age: prefs.maxAge,
    preferred_gender: prefs.preferredGender,
    preferred_locations: prefs.preferredLocations,
    dealbreakers: prefs.dealbreakers,
    priority_tags: prefs.priorityTags,
    // camelCase mirrors for ha2 web
    minAge: prefs.minAge,
    maxAge: prefs.maxAge,
    preferredGender: prefs.preferredGender,
    preferredLocations: prefs.preferredLocations,
    priorityTags: prefs.priorityTags,
  };
}

export async function GET(request: NextRequest) {
  try {
    const user = await resolveHa2UserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }
    await ensureHa2UserPersisted(user).catch(() => user);
    const prefs = await getMatchPreferences(user.id);
    return NextResponse.json(wireResponse(prefs));
  } catch (error) {
    console.error("[match/preferences GET]", error);
    return NextResponse.json({ error: "加载偏好失败" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await resolveHa2UserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }
    await ensureHa2UserPersisted(user).catch(() => user);
    const body = await request.json();

    const parseAge = (v: unknown): number | null | -1 => {
      if (v == null || v === "") return null;
      const n = typeof v === "number" ? v : Number(v);
      if (!Number.isFinite(n)) return -1;
      if (n < 18 || n > 100) return -1;
      return Math.round(n);
    };

    const minAge = parseAge(body.minAge ?? body.min_age);
    const maxAge = parseAge(body.maxAge ?? body.max_age);
    if (minAge === -1 || maxAge === -1) {
      return NextResponse.json(
        { error: "年龄只能填写 18-100 之间的数字" },
        { status: 400 },
      );
    }
    if (minAge != null && maxAge != null && minAge > maxAge) {
      return NextResponse.json(
        { error: "最小年龄不能大于最大年龄" },
        { status: 400 },
      );
    }

    const genderRaw = body.preferredGender ?? body.preferred_gender ?? null;
    const preferredGender =
      genderRaw === "male" || genderRaw === "female" || genderRaw === "any"
        ? genderRaw
        : null;

    const asList = (v: unknown): string[] => {
      if (Array.isArray(v)) {
        return v
          .map((x) => String(x).trim())
          .filter(Boolean);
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
    };

    const next: MatchPreferencesState = {
      minAge,
      maxAge,
      preferredGender,
      preferredLocations: asList(body.preferredLocations ?? body.preferred_locations),
      dealbreakers: asList(body.dealbreakers),
      priorityTags: asList(body.priorityTags ?? body.priority_tags),
    };

    const saved = await saveMatchPreferences(user.id, next);
    return NextResponse.json({
      ...wireResponse(saved),
      notice: "偏好已保存",
    });
  } catch (error) {
    console.error("[match/preferences PATCH]", error);
    return NextResponse.json({ error: "保存偏好失败" }, { status: 500 });
  }
}
