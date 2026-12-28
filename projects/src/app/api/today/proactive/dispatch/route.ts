import { NextRequest, NextResponse } from "next/server";
import { dispatchArchiveProactive } from "@/lib/archive-proactive";
import { dispatchTodayProactive } from "@/lib/today-proactive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isLoopbackHost(value: string): boolean {
  const host = value.split(",")[0]?.trim() || "";
  return (
    host.startsWith("127.0.0.1") ||
    host.startsWith("localhost") ||
    host.startsWith("[::1]")
  );
}

function isLocalRequest(request: NextRequest): boolean {
  const host = request.headers.get("host") || "";
  const forwarded = request.headers.get("x-forwarded-host") || "";
  if (!isLoopbackHost(host)) return false;
  // Next may set x-forwarded-host from Host for loopback requests; reject only
  // when it points somewhere non-local (e.g. proxied through nginx).
  if (forwarded && !isLoopbackHost(forwarded)) return false;
  return true;
}

export async function POST(request: NextRequest) {
  const token = request.headers.get("x-ha2-internal") || "";
  const expected = process.env.HA2_INTERNAL_TOKEN || "ha2-local-cron";
  if (!isLocalRequest(request) || token !== expected) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  try {
    const force = request.nextUrl.searchParams.get("force") === "1";
    const result = await dispatchTodayProactive({ force });
    const archive = await dispatchArchiveProactive({ force });
    return NextResponse.json({ ...result, archive });
  } catch (error) {
    console.error("[today/proactive/dispatch] POST", error);
    return NextResponse.json({ error: "主动消息分发失败" }, { status: 500 });
  }
}
