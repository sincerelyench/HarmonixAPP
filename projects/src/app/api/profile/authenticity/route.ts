import { NextRequest, NextResponse } from "next/server";
import { getDbPool, ensureHa2Schema } from "@/lib/db";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import {
  applyAuthenticityOp,
  buildAuthenticityView,
  parseAuthenticity,
  type AuthOp,
  type FileSlotKey,
} from "@/lib/authenticity";
import { dropMissingFiles, refreshPhotoComparison } from "@/lib/authenticity-files";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FILE_SLOTS = new Set<FileSlotKey>([
  "photoLiveness",
  "workWecom",
  "workBadge",
  "workSocial",
  "property",
  "appearance",
  "vehicle",
  "educationFile",
  "idCard",
  "idFace",
  "marriage",
  "incomeTaxRecord",
  "incomeTaxDetail",
]);

function readOp(body: Record<string, unknown>): AuthOp | null {
  const op = body.op;
  if (op === "remove-photo") {
    return { op, index: Number(body.index) };
  }
  if (op === "clear-file") {
    const slot = body.slot;
    if (typeof slot !== "string" || !FILE_SLOTS.has(slot as FileSlotKey)) return null;
    return { op, slot: slot as FileSlotKey };
  }
  if (op === "set-education-code") {
    return { op, code: String(body.code ?? "") };
  }
  return null;
}

async function loadState(userId: string) {
  const pool = getDbPool();
  const result = await pool.query(
    `SELECT profile FROM ha2_users WHERE id = $1 LIMIT 1`,
    [userId],
  );
  const profile = result.rows[0]?.profile;
  const record =
    profile && typeof profile === "object" && !Array.isArray(profile)
      ? (profile as Record<string, unknown>)
      : {};
  return parseAuthenticity(record.authenticity);
}

async function saveState(userId: string, state: ReturnType<typeof parseAuthenticity>) {
  const pool = getDbPool();
  await pool.query(
    `UPDATE ha2_users
     SET profile = COALESCE(profile, '{}'::jsonb) || jsonb_build_object('authenticity', $2::jsonb),
         updated_at = NOW()
     WHERE id = $1`,
    [userId, JSON.stringify(state)],
  );
}

export async function GET(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const currentUser = await resolveHa2UserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    await ensureHa2UserPersisted(currentUser);
    const loaded = await dropMissingFiles(currentUser.id, await loadState(currentUser.id));
    const state = await refreshPhotoComparison(currentUser.id, loaded);
    await saveState(currentUser.id, state);
    return NextResponse.json({ sections: buildAuthenticityView(state) });
  } catch (error) {
    console.error("[authenticity] GET error:", error);
    return NextResponse.json({ error: "读取真实性资料失败" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const currentUser = await resolveHa2UserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    const persisted = await ensureHa2UserPersisted(currentUser);
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: "请求体无效" }, { status: 400 });
    }
    if (body.op === "add-photo" || body.op === "set-file") {
      return NextResponse.json({ error: "请上传文件本身，不能只提交文件名" }, { status: 400 });
    }
    const op = readOp(body);
    if (!op) {
      return NextResponse.json({ error: "无法识别的提交" }, { status: 400 });
    }
    const current = await dropMissingFiles(persisted.id, await loadState(persisted.id));
    const applied = applyAuthenticityOp(current, op);
    if (applied.error) {
      return NextResponse.json({ error: applied.error }, { status: 400 });
    }
    const state = await refreshPhotoComparison(persisted.id, applied.state);
    await saveState(persisted.id, state);
    return NextResponse.json({ sections: buildAuthenticityView(state) });
  } catch (error) {
    console.error("[authenticity] POST error:", error);
    return NextResponse.json({ error: "保存真实性资料失败" }, { status: 500 });
  }
}
