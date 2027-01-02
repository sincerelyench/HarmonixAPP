import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema, getDbPool } from "@/lib/db";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { ProfileFieldValidationError } from "@/lib/profile-fields";
import { getStoredProfileFields } from "@/lib/profile-field-db";
import {
  parseProfileTurnRequest,
  processProfileTurn,
} from "@/lib/profile-turn";
import { looksSensitive } from "@/lib/connector-memory";
import { insertMemoryIfNew } from "@/lib/connector-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function rememberTurnAnswer(userId: string, message: string): Promise<void> {
  const content = message.trim().slice(0, 300);
  if (content.length < 2 || looksSensitive(content)) return;
  await insertMemoryIfNew(getDbPool(), {
    userId,
    source: "conversation",
    kind: "context",
    content,
  });
}

async function syncBasicProfileFromFields(userId: string): Promise<void> {
  const stored = await getStoredProfileFields(userId);
  const ageRaw = stored.age?.value;
  const age =
    typeof ageRaw === "number"
      ? ageRaw
      : typeof ageRaw === "string" && /^\d+$/.test(ageRaw)
        ? Number(ageRaw)
        : null;
  const city =
    typeof stored.city?.value === "string" ? stored.city.value.trim() : "";
  const occupation =
    typeof stored.occupation?.value === "string"
      ? stored.occupation.value.trim()
      : "";
  if ((age == null || age <= 0) && !city && !occupation) return;
  const pool = getDbPool();
  const patch: Record<string, unknown> = {};
  if (city) patch.city = city;
  if (occupation) patch.occupation = occupation;
  await pool.query(
    `UPDATE ha2_users
     SET age = COALESCE($2, age),
         profile = COALESCE(profile, '{}'::jsonb) || $3::jsonb,
         updated_at = NOW()
     WHERE id = $1`,
    [userId, age && age > 0 ? Math.round(age) : null, JSON.stringify(patch)],
  );
}

export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const currentUser = await resolveHa2UserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    const user = await ensureHa2UserPersisted(currentUser).catch(() => currentUser);
    const body = await request.json().catch(() => null);
    const parsed = parseProfileTurnRequest(body);
    const response = await processProfileTurn(user.id, parsed);
    if (!response.safety_flag) {
      await rememberTurnAnswer(user.id, parsed.message).catch(() => undefined);
      await syncBasicProfileFromFields(user.id).catch(() => undefined);
    }
    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof ProfileFieldValidationError) {
      return NextResponse.json(
        { error: error.message, code: "PROFILE_FIELD_VALIDATION_FAILED" },
        { status: 422 },
      );
    }
    console.error("[profile-fields/turn POST]", error);
    return NextResponse.json({ error: "处理对话轮次失败" }, { status: 500 });
  }
}
