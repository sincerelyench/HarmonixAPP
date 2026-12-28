import { randomUUID } from "node:crypto";
import { getDbPool } from "@/lib/db";
import { comparePerson } from "@/lib/face-compare";
import { mediaAllowed, sniffMedia } from "@/lib/media-sniff";
import {
  PHOTO_MAX,
  PHOTO_MIN,
  applyAuthenticityOp,
  parseAuthenticity,
  type AuthenticityState,
  type FileSlotKey,
} from "@/lib/authenticity";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_VIDEO_BYTES = 20 * 1024 * 1024;

const SLOT_KIND: Record<FileSlotKey | "photos", "image" | "video" | "file" | "camera"> = {
  photos: "image",
  photoLiveness: "video",
  workWecom: "image",
  workBadge: "image",
  workSocial: "file",
  property: "image",
  appearance: "image",
  vehicle: "image",
  educationFile: "file",
  idCard: "file",
  idFace: "camera",
  marriage: "file",
  incomeTaxRecord: "file",
  incomeTaxDetail: "file",
};

export function slotKind(slot: string): "image" | "video" | "file" | "camera" | null {
  return SLOT_KIND[slot as FileSlotKey | "photos"] ?? null;
}

export async function storeAuthenticityFile(input: {
  userId: string;
  slot: string;
  fileName: string;
  bytes: Buffer;
}): Promise<{ id: string; mime: string; size: number; fileName: string } | { error: string }> {
  const kind = slotKind(input.slot);
  if (!kind) return { error: "没有这一项材料" };
  if (input.bytes.length <= 0) return { error: "文件是空的，没有保存" };
  const limit = kind === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (input.bytes.length > limit) return { error: "文件太大，没有保存" };
  const mime = sniffMedia(input.bytes);
  if (!mime || !mediaAllowed(kind, mime)) {
    return { error: "文件内容不是这一项要的图片、PDF 或录像，没有保存" };
  }
  const id = randomUUID();
  const fileName = (input.fileName || "材料").replace(/[^\w.\-\u4e00-\u9fff]+/g, "_").slice(0, 120) || "材料";
  const pool = getDbPool();
  await pool.query(
    `INSERT INTO ha2_authenticity_files (id, user_id, slot, file_name, mime, size, bytes)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [id, input.userId, input.slot, fileName, mime, input.bytes.length, input.bytes],
  );
  return { id, mime, size: input.bytes.length, fileName };
}

async function ownedIds(userId: string, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const pool = getDbPool();
  const result = await pool.query(
    `SELECT id FROM ha2_authenticity_files WHERE user_id = $1 AND id = ANY($2::text[])`,
    [userId, ids],
  );
  return new Set(result.rows.map((row: { id: string }) => row.id));
}

function receiptIds(state: AuthenticityState): string[] {
  const ids = state.photos.map((photo) => photo.fileId);
  const slots: FileSlotKey[] = [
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
  ];
  for (const slot of slots) {
    const receipt = state[slot];
    if (receipt) ids.push(receipt.fileId);
  }
  return ids;
}

export async function dropMissingFiles(userId: string, state: AuthenticityState): Promise<AuthenticityState> {
  const ids = receiptIds(state);
  const owned = await ownedIds(userId, ids);
  const next = parseAuthenticity(state);
  next.photos = next.photos.filter((photo) => owned.has(photo.fileId));
  const slots: FileSlotKey[] = [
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
  ];
  for (const slot of slots) {
    const receipt = next[slot];
    if (receipt && !owned.has(receipt.fileId)) next[slot] = null;
  }
  return next;
}

function photosReady(state: AuthenticityState): boolean {
  return (
    state.photos.length >= PHOTO_MIN &&
    state.photos.length <= PHOTO_MAX &&
    state.photoLiveness !== null
  );
}

export async function refreshPhotoComparison(
  userId: string,
  state: AuthenticityState,
  force = false,
): Promise<AuthenticityState> {
  if (!photosReady(state) || !state.photoLiveness) {
    return { ...state, photoComparison: null };
  }
  const serviceConfigured = Boolean(process.env.FACE_COMPARE_URL?.trim());
  if (!force && state.photoComparison && (state.photoComparison.available || !serviceConfigured)) {
    return state;
  }
  const ids = [...state.photos.map((photo) => photo.fileId), state.photoLiveness.fileId];
  const pool = getDbPool();
  const result = await pool.query(
    `SELECT id, bytes FROM ha2_authenticity_files WHERE user_id = $1 AND id = ANY($2::text[])`,
    [userId, ids],
  );
  const byId = new Map<string, Buffer>(
    result.rows.map((row: { id: string; bytes: Buffer }) => [row.id, row.bytes]),
  );
  const photos = state.photos.map((photo) => byId.get(photo.fileId)).filter((item): item is Buffer => item != null);
  const video = byId.get(state.photoLiveness.fileId);
  const checkedAt = new Date().toISOString();
  if (photos.length !== state.photos.length || !video || video.length <= 0) {
    return {
      ...state,
      photoComparison: {
        available: false,
        matched: false,
        detail: "照片或录像没有真正保存下来，不能比对，也不能使用。",
        checkedAt,
      },
    };
  }
  const compared = await comparePerson(photos, video);
  return { ...state, photoComparison: { ...compared, checkedAt } };
}

export async function deleteAuthenticityFile(userId: string, fileId: string): Promise<void> {
  const pool = getDbPool();
  await pool.query(`DELETE FROM ha2_authenticity_files WHERE id = $1 AND user_id = $2`, [fileId, userId]);
}

export async function readOwnedFile(userId: string, fileId: string): Promise<{
  mime: string;
  fileName: string;
  bytes: Buffer;
} | null> {
  const pool = getDbPool();
  const result = await pool.query(
    `SELECT mime, file_name, bytes FROM ha2_authenticity_files WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [fileId, userId],
  );
  const row = result.rows[0] as { mime: string; file_name: string; bytes: Buffer } | undefined;
  if (!row?.bytes?.length) return null;
  return { mime: row.mime, fileName: row.file_name, bytes: row.bytes };
}
