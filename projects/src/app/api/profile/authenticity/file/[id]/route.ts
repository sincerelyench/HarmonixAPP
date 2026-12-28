import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema } from "@/lib/db";
import { resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { readOwnedFile } from "@/lib/authenticity-files";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await ensureHa2Schema();
    const currentUser = await resolveHa2UserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    const { id } = await context.params;
    const file = await readOwnedFile(currentUser.id, id);
    if (!file) {
      return NextResponse.json({ error: "没有这份已保存的文件" }, { status: 404 });
    }
    return new NextResponse(new Uint8Array(file.bytes), {
      headers: {
        "Content-Type": file.mime,
        "Content-Disposition": `inline; filename="${encodeURIComponent(file.fileName)}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[authenticity] file read error:", error);
    return NextResponse.json({ error: "读取已保存的文件失败" }, { status: 500 });
  }
}
