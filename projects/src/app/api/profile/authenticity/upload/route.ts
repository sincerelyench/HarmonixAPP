import { NextRequest, NextResponse } from "next/server";
import { getDbPool, ensureHa2Schema } from "@/lib/db";
import { ensureHa2UserPersisted, resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import {
  applyAuthenticityOp,
  buildAuthenticityView,
  parseAuthenticity,
  type FileSlotKey,
} from "@/lib/authenticity";
import {
  deleteAuthenticityFile,
  dropMissingFiles,
  refreshPhotoComparison,
  slotKind,
  storeAuthenticityFile,
} from "@/lib/authenticity-files";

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

async function loadState(userId: string) {
  const pool = getDbPool();
  const result = await pool.query(`SELECT profile FROM ha2_users WHERE id = $1 LIMIT 1`, [userId]);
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

export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const currentUser = await resolveHa2UserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    const persisted = await ensureHa2UserPersisted(currentUser);
    const form = await request.formData();
    const op = form.get("op");
    const uploaded = form.get("file");
    if ((op !== "add-photo" && op !== "set-file") || !(uploaded instanceof File)) {
      return NextResponse.json({ error: "请上传文件本身" }, { status: 400 });
    }
    const slot = op === "add-photo" ? "photos" : String(form.get("slot") ?? "");
    if (op === "set-file" && !FILE_SLOTS.has(slot as FileSlotKey)) {
      return NextResponse.json({ error: "没有这一项材料" }, { status: 400 });
    }
    if (!slotKind(slot)) {
      return NextResponse.json({ error: "没有这一项材料" }, { status: 400 });
    }
    const bytes = Buffer.from(await uploaded.arrayBuffer());
    const stored = await storeAuthenticityFile({
      userId: persisted.id,
      slot,
      fileName: uploaded.name || "材料",
      bytes,
    });
    if ("error" in stored) {
      return NextResponse.json({ error: stored.error }, { status: 400 });
    }
    const current = await dropMissingFiles(persisted.id, await loadState(persisted.id));
    const applied = applyAuthenticityOp(
      current,
      op === "add-photo"
        ? { op, fileName: stored.fileName, size: stored.size, fileId: stored.id, mime: stored.mime }
        : {
            op,
            slot: slot as FileSlotKey,
            fileName: stored.fileName,
            size: stored.size,
            fileId: stored.id,
            mime: stored.mime,
          },
    );
    if (applied.error) {
      await deleteAuthenticityFile(persisted.id, stored.id);
      return NextResponse.json({ error: applied.error }, { status: 400 });
    }
    const state = await refreshPhotoComparison(persisted.id, applied.state, true);
    await saveState(persisted.id, state);
    return NextResponse.json({ sections: buildAuthenticityView(state) });
  } catch (error) {
    console.error("[authenticity] upload error:", error);
    return NextResponse.json({ error: "保存文件失败" }, { status: 500 });
  }
}
