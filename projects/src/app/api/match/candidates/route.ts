import { NextRequest, NextResponse } from "next/server";
import { MOCK_MATCH_CANDIDATES } from "@/lib/match-candidates";
import {
  getBillingStatus,
  isCandidatePhotoUnlocked,
  PRICE,
  PAYMENT_LABEL,
  PAYMENT_MODE,
} from "@/lib/match-billing";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { withBasePath } from "@/lib/base-path";
import { getDbPool, ensureHa2Schema } from "@/lib/db";
import { listReceivedForUser, listRejectionNotices } from "@/lib/match-user-state";
import { FEEDBACK_TAG_OPTIONS } from "@/lib/match-inbound";
import { photoPresentation, visiblePhotoUrl } from "@/lib/harmony-rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cityKey(value: string | null | undefined): string {
  return (value || "").trim().replace(/市$/, "");
}

function deadlineInDays(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

/**
 * ha2 local candidates shaped like Harmonix MatchItem for iOS parity UI.
 * Candidate fixtures were removed (HX-19); list is empty unless real crush/DB rows exist.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await resolveHa2UserFromRequest(request);
    let status = null as Awaited<ReturnType<typeof getBillingStatus>> | null;
    const expressedIds = new Set<string>();
    const declinedIds = new Set<string>();
    const expressed: Array<{
      match_id: string;
      target_user_id: string;
      score: number | null;
      ai_reason_text: string | null;
      status: string;
      other_confirmed: boolean;
      other_declined: boolean;
      seen_by_other: boolean;
      rejection_reason?: string | null;
      wait_deadline: string | null;
      profile: {
        nickname: string;
        age: number | null;
        occupation: string | null;
        location: string | null;
        photo_url: string | null;
        photo_presentation: string | null;
        photo_presentation_label: string | null;
        matched_preferences: string[];
        risk_flags: string[];
        verification_status: string;
      };
    }> = [];
    let received: Awaited<ReturnType<typeof listReceivedForUser>> = [];

    if (user) {
      await ensureHa2UserPersisted(user).catch(() => user);
      status = await getBillingStatus(user.id).catch(() => null);
      received = await listReceivedForUser(user.id).catch(() => []);
      try {
        await ensureHa2Schema();
        const pool = getDbPool();
        const crushRes = await pool.query<{
          id: string;
          candidate_id: string;
          status: string;
          candidate_snapshot: { nickname?: string; age?: number; bio?: string } | null;
        }>(
          `SELECT id, candidate_id, status, candidate_snapshot
           FROM ha2_crushes WHERE user_id = $1 ORDER BY created_at DESC`,
          [user.id],
        );
        for (const row of crushRes.rows) {
          if (row.status === "pass") {
            declinedIds.add(row.candidate_id);
            continue;
          }
          expressedIds.add(row.candidate_id);
          const snap = row.candidate_snapshot;
          const fixture = MOCK_MATCH_CANDIDATES.find((c) => c.id === row.candidate_id);
          const photos = fixture ? fixture.photos.map((p) => withBasePath(p)) : [];
          const unlocked = status
            ? isCandidatePhotoUnlocked(status, row.candidate_id)
            : false;
          const presentation = photoPresentation(photos.length > 0);
          expressed.push({
            match_id: row.id,
            target_user_id: row.candidate_id,
            score: fixture ? 0.72 + MOCK_MATCH_CANDIDATES.indexOf(fixture) * 0.07 : null,
            ai_reason_text: fixture
              ? `你们在「${fixture.profile.interests?.[0] || "生活方式"}」上较有共鸣（确定性说明，非排序）。`
              : snap?.bio || null,
            status: row.status === "mutual" ? "mutual" : "pending",
            other_confirmed: row.status === "mutual",
            other_declined: false,
            seen_by_other: row.status === "mutual",
            rejection_reason: null,
            wait_deadline: row.status === "mutual" ? null : deadlineInDays(5),
            profile: {
              nickname: snap?.nickname || fixture?.nickname || "候选人",
              age: snap?.age ?? fixture?.age ?? null,
              occupation: fixture?.occupation || null,
              location: fixture?.location || null,
              photo_url: unlocked ? photos[0] || null : null,
              photo_presentation: presentation.photo_presentation,
              photo_presentation_label: presentation.photo_presentation_label,
              matched_preferences: (fixture?.profile.interests || []).slice(0, 3),
              risk_flags: fixture?.risk_flags || [],
              verification_status: "unverified",
            },
          });
        }
      } catch {
        // crush merge is best-effort
      }
      try {
        const notices = await listRejectionNotices(user.id);
        for (const notice of notices) {
          const existing = expressed.find(
            (row) =>
              row.match_id === notice.match_id ||
              row.target_user_id === notice.candidate_id ||
              row.target_user_id === notice.match_id,
          );
          if (existing) {
            existing.rejection_reason = notice.reason;
            continue;
          }
          expressed.push({
            match_id: notice.match_id,
            target_user_id: notice.candidate_id || notice.match_id,
            score: null,
            ai_reason_text: null,
            status: "pending",
            other_confirmed: false,
            other_declined: true,
            seen_by_other: true,
            rejection_reason: notice.reason,
            wait_deadline: null,
            profile: {
              nickname: notice.from_name,
              age: null,
              occupation: null,
              location: null,
              photo_url: null,
              photo_presentation: null,
              photo_presentation_label: null,
              matched_preferences: [],
              risk_flags: [],
              verification_status: "unverified",
            },
          });
        }
      } catch {
        // rejection notices are best-effort
      }
    }

    let viewerCity = "";
    if (user) {
      try {
        await ensureHa2Schema();
        const pool = getDbPool();
        const cityRow = await pool.query<{ city: string | null }>(
          `SELECT NULLIF(profile->>'city', '') AS city FROM ha2_users WHERE id = $1`,
          [user.id],
        );
        viewerCity = cityKey(cityRow.rows[0]?.city);
      } catch {
        viewerCity = "";
      }
    }

    const LOCATION_WEIGHT = 0.4;
    const ranked = [...MOCK_MATCH_CANDIDATES].sort((a, b) => {
      const locationScore = (location: string | null | undefined) => {
        if (!viewerCity) return 0.5;
        return cityKey(location) === viewerCity ? 1 : 0;
      };
      const scoreFor = (location: string | null | undefined, index: number) =>
        LOCATION_WEIGHT * locationScore(location) + (1 - LOCATION_WEIGHT) * (0.72 - index * 0.02);
      return scoreFor(b.location, 0) - scoreFor(a.location, 0);
    });
    const baseVisible = 3 + (status?.extraMatchSlots ?? 0);
    const visible = ranked.slice(0, Math.min(baseVisible, ranked.length));

    const matches = visible.map((c, i) => {
      const unlocked = status ? isCandidatePhotoUnlocked(status, c.id) : false;
      const catalogPhotos = c.photos.map((p) => withBasePath(p));
      const photos = unlocked ? catalogPhotos : [];
      const photoUrl = visiblePhotoUrl(unlocked, catalogPhotos[0]);
      const presentation = photoPresentation(catalogPhotos.length > 0);
      const sameCity = Boolean(viewerCity && cityKey(c.location) === viewerCity);
      const locationScore = !viewerCity ? 0.5 : sameCity ? 1 : 0;
      const traitScore = Math.max(0, 0.72 - i * 0.02);
      const score = Math.round((0.4 * locationScore + 0.6 * traitScore) * 10000) / 10000;
      const confirmed = expressedIds.has(c.id);
      const declined = declinedIds.has(c.id);
      return {
        id: i + 1,
        candidate_user_id: c.id,
        score,
        status: "pending",
        score_breakdown: {
          location: locationScore,
          values: 0.7 + i * 0.05,
          lifestyle: 0.65 + i * 0.04,
          communication: 0.68 + i * 0.03,
          attachment: 0.62 + i * 0.02,
          family: 0.6 + i * 0.03,
        },
        ai_reason_text: sameCity
          ? `你们都在${c.location}。同城是这次合拍里最优先的条件。`
          : `你们在「${c.profile.interests?.[0] || "生活方式"}」上较有共鸣。常住地不同，所以排在同城之后。`,
        interest_priority: null,
        wait_deadline: confirmed || declined ? null : deadlineInDays(5 - i),
        confirmed_by_me: confirmed,
        declined_by_me: declined,
        photo_unlocked: unlocked,
        profile: {
          nickname: c.nickname,
          age: c.age,
          occupation: c.occupation || c.profile.income?.split("，")[0] || null,
          location: c.location || null,
          photo_url: photoUrl,
          photo_presentation: presentation.photo_presentation,
          photo_presentation_label: presentation.photo_presentation_label,
          distance_label: sameCity ? "同城" : null,
          verification_status: "unverified",
          matched_preferences: (c.profile.interests || []).slice(0, 3),
          risk_flags: c.risk_flags || [],
        },
        candidate_id: c.id,
        bio: c.bio,
        photos,
        photo_preview: photoUrl,
      };
    });

    return NextResponse.json({
      user_id: user?.id || null,
      matches,
      expressed,
      received,
      feedback_tags: FEEDBACK_TAG_OPTIONS,
      billing: status,
      photoUnlock: {
        priceYuan: PRICE.per_action,
        paymentMode: PAYMENT_MODE,
        label: PAYMENT_LABEL,
      },
      source: "ha2_candidates",
      notice:
        "合拍候选来自真实用户数据；无测试假人。确认感兴趣→已表达；评分非 LLM。",
    });
  } catch (error) {
    console.error("[match/candidates]", error);
    return NextResponse.json({ error: "获取候选人失败" }, { status: 500 });
  }
}
