import { NextRequest, NextResponse } from "next/server";
import { getDbPool, ensureHa2Schema } from "@/lib/db";
import { resolveHa2UserFromRequest } from "@/lib/ha2-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type FocusRow = {
  title: string;
  detail: string | null;
  source_mode: string | null;
  source_text: string | null;
  updated_at: string | Date;
};

function toFocus(row: FocusRow) {
  return {
    title: row.title,
    detail: row.detail ?? undefined,
    sourceMode: row.source_mode ?? undefined,
    sourceText: row.source_text ?? undefined,
    updatedAt:
      row.updated_at instanceof Date
        ? row.updated_at.getTime()
        : new Date(row.updated_at).getTime(),
  };
}

export async function GET(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
    const pool = getDbPool();
    const res = await pool.query<FocusRow>(
      `SELECT title, detail, source_mode, source_text, updated_at
       FROM ha2_global_focus WHERE user_id = $1`,
      [user.id],
    );
    return NextResponse.json({ focus: res.rows[0] ? toFocus(res.rows[0]) : null });
  } catch (error) {
    console.error("[global-focus] GET", error);
    return NextResponse.json({ error: "读取全局 Focus 失败" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
    const body = (await request.json().catch(() => null)) as {
      title?: unknown;
      detail?: unknown;
      sourceMode?: unknown;
      sourceText?: unknown;
    } | null;
    const title = typeof body?.title === "string" ? body.title.trim().slice(0, 80) : "";
    if (!title) {
      return NextResponse.json({ error: "目标不能为空" }, { status: 400 });
    }
    const detail =
      typeof body?.detail === "string" ? body.detail.trim().slice(0, 400) : null;
    const sourceMode =
      typeof body?.sourceMode === "string" ? body.sourceMode.trim().slice(0, 40) : null;
    const sourceText =
      typeof body?.sourceText === "string" ? body.sourceText.trim().slice(0, 600) : null;
    const pool = getDbPool();
    const res = await pool.query<FocusRow>(
      `INSERT INTO ha2_global_focus
         (user_id, title, detail, source_mode, source_text, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (user_id) DO UPDATE
         SET title = EXCLUDED.title,
             detail = COALESCE(EXCLUDED.detail, ha2_global_focus.detail),
             source_mode = COALESCE(EXCLUDED.source_mode, ha2_global_focus.source_mode),
             source_text = COALESCE(EXCLUDED.source_text, ha2_global_focus.source_text),
             updated_at = NOW()
       RETURNING title, detail, source_mode, source_text, updated_at`,
      [user.id, title, detail, sourceMode, sourceText],
    );
    return NextResponse.json({ focus: toFocus(res.rows[0]) });
  } catch (error) {
    console.error("[global-focus] PUT", error);
    return NextResponse.json({ error: "保存全局 Focus 失败" }, { status: 500 });
  }
}
