/**
 * Persist ha2 match UX state on ha2_users.profile (preferences, declined inbound, feedback).
 * Does not affect deterministic fixture scores.
 */

import { getDbPool, ensureHa2Schema } from "@/lib/db";
import {
  DEFAULT_MATCH_PREFERENCES,
  MOCK_RECEIVED_INTERESTS,
  type MatchPreferencesState,
  type ReceivedInterestFixture,
} from "@/lib/match-inbound";
import {
  offerFromRejectionReason,
  readRejectionNotices,
  type RejectionNotice,
} from "@/lib/plan-offer";

type ProfileBlob = Record<string, unknown>;

async function readProfile(userId: string): Promise<ProfileBlob> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const res = await pool.query<{ profile: ProfileBlob | null }>(
    `SELECT profile FROM ha2_users WHERE id = $1`,
    [userId],
  );
  const raw = res.rows[0]?.profile;
  return raw && typeof raw === "object" ? { ...raw } : {};
}

async function writeProfile(userId: string, profile: ProfileBlob): Promise<void> {
  await ensureHa2Schema();
  const pool = getDbPool();
  await pool.query(
    `UPDATE ha2_users SET profile = $2::jsonb, updated_at = NOW() WHERE id = $1`,
    [userId, JSON.stringify(profile)],
  );
}

export async function getMatchPreferences(userId: string): Promise<MatchPreferencesState> {
  const profile = await readProfile(userId);
  const raw = profile.match_preferences;
  if (!raw || typeof raw !== "object") return { ...DEFAULT_MATCH_PREFERENCES };
  const p = raw as Partial<MatchPreferencesState>;
  return {
    minAge: typeof p.minAge === "number" ? p.minAge : null,
    maxAge: typeof p.maxAge === "number" ? p.maxAge : null,
    preferredGender:
      p.preferredGender === "male" ||
      p.preferredGender === "female" ||
      p.preferredGender === "any"
        ? p.preferredGender
        : null,
    preferredLocations: Array.isArray(p.preferredLocations)
      ? p.preferredLocations.filter((x): x is string => typeof x === "string")
      : [],
    dealbreakers: Array.isArray(p.dealbreakers)
      ? p.dealbreakers.filter((x): x is string => typeof x === "string")
      : [],
    priorityTags: Array.isArray(p.priorityTags)
      ? p.priorityTags.filter((x): x is string => typeof x === "string")
      : [],
  };
}

export async function saveMatchPreferences(
  userId: string,
  next: MatchPreferencesState,
): Promise<MatchPreferencesState> {
  const profile = await readProfile(userId);
  profile.match_preferences = next;
  await writeProfile(userId, profile);
  return next;
}

export async function listReceivedForUser(userId: string): Promise<ReceivedInterestFixture[]> {
  const profile = await readProfile(userId);
  const declined = new Set(
    Array.isArray(profile.declined_received_ids)
      ? (profile.declined_received_ids as unknown[]).filter(
          (x): x is string => typeof x === "string",
        )
      : [],
  );
  // Refresh deadlines relative to "now" for demo urgency UX
  return MOCK_RECEIVED_INTERESTS.filter((r) => !declined.has(r.match_id)).map((r) => {
    const fixture = MOCK_RECEIVED_INTERESTS.find((x) => x.match_id === r.match_id)!;
    return { ...fixture };
  });
}

export async function listRejectionNotices(userId: string): Promise<RejectionNotice[]> {
  const profile = await readProfile(userId);
  return readRejectionNotices(profile);
}

/**
 * Tell another ha2 user why they were declined, and open 提升计划 only when
 * the reason names something they could practice. Does not change crush status.
 */
export async function deliverRejectionReason(input: {
  targetUserId: string;
  matchId: string;
  fromName: string;
  reason: string;
  candidateId?: string | null;
}): Promise<void> {
  const reason = input.reason.trim();
  const targetUserId = input.targetUserId.trim();
  if (!reason || !targetUserId) return;
  await ensureHa2Schema();
  const pool = getDbPool();
  const exists = await pool.query(`SELECT id FROM ha2_users WHERE id = $1`, [targetUserId]);
  if (!exists.rows[0]) return;

  const profile = await readProfile(targetUserId);
  const notices = readRejectionNotices(profile).filter((n) => n.match_id !== input.matchId);
  notices.push({
    match_id: input.matchId,
    candidate_id: input.candidateId || null,
    from_name: input.fromName.trim() || "对方",
    reason: reason.slice(0, 200),
  });
  profile.rejection_notices = notices.slice(-20);
  const offer = offerFromRejectionReason(reason);
  if (offer) profile.plan_offer = offer;
  await writeProfile(targetUserId, profile);
}

export async function declineReceivedInterest(
  userId: string,
  matchId: string,
  reason?: string | null,
  fromName?: string | null,
): Promise<{ ok: boolean }> {
  const profile = await readProfile(userId);
  const declined = new Set(
    Array.isArray(profile.declined_received_ids)
      ? (profile.declined_received_ids as unknown[]).filter(
          (x): x is string => typeof x === "string",
        )
      : [],
  );
  declined.add(matchId);
  profile.declined_received_ids = [...declined];
  await writeProfile(userId, profile);
  const trimmed = (reason || "").trim();
  if (trimmed) {
    const fixture = MOCK_RECEIVED_INTERESTS.find((row) => row.match_id === matchId);
    if (fixture?.requester_user_id) {
      await deliverRejectionReason({
        targetUserId: fixture.requester_user_id,
        matchId,
        fromName: (fromName || "").trim() || "对方",
        reason: trimmed,
        candidateId: fixture.requester_user_id,
      }).catch(() => undefined);
    }
  }
  return { ok: true };
}

export async function saveMatchFeedback(
  userId: string,
  payload: {
    matchId: string | number;
    candidateId?: string | null;
    text?: string | null;
    tags?: string[] | null;
  },
): Promise<{ ok: boolean }> {
  const profile = await readProfile(userId);
  const prev = Array.isArray(profile.match_feedback) ? profile.match_feedback : [];
  prev.push({
    match_id: payload.matchId,
    candidate_id: payload.candidateId || null,
    text: payload.text || null,
    tags: payload.tags || null,
    created_at: new Date().toISOString(),
  });
  profile.match_feedback = prev.slice(-50);
  await writeProfile(userId, profile);
  return { ok: true };
}

/** Mark inbound as seen so requester「已表达」can show 对方已查看 (local demo). */
export async function markReceivedSeen(userId: string): Promise<void> {
  const profile = await readProfile(userId);
  profile.received_seen_at = new Date().toISOString();
  await writeProfile(userId, profile);
}
