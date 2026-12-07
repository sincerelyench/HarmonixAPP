/**
 * Proxy ha2 → Harmonix FastAPI /personal-agent/*
 * Client: input/display/approvals only; server owns lifecycle.
 */
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function upstreamBase(): string {
  return (
    process.env.HARMONIX_API_INTERNAL?.trim() ||
    process.env.NEXT_PUBLIC_HARMONIX_API_BASE?.trim() ||
    "http://127.0.0.1:18000/ha/api/v1"
  ).replace(/\/+$/, "");
}

async function proxy(req: NextRequest, path: string[]): Promise<NextResponse> {
  const sub = path.join("/");
  const url = `${upstreamBase()}/personal-agent/${sub}${req.nextUrl.search}`;
  const headers = new Headers();
  const auth = req.headers.get("authorization");
  if (auth) headers.set("authorization", auth);
  const cookie = req.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);
  const contentType = req.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);

  const init: RequestInit = {
    method: req.method,
    headers,
    cache: "no-store",
  };
  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = await req.arrayBuffer();
  }

  try {
    const res = await fetch(url, init);
    const buf = await res.arrayBuffer();
    return new NextResponse(buf, {
      status: res.status,
      headers: {
        "content-type": res.headers.get("content-type") || "application/json",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        code: "PA_UPSTREAM_UNAVAILABLE",
        message: "Personal Agent 上游不可用",
        detail: String(err),
      },
      { status: 503 },
    );
  }
}

type Ctx = { params: Promise<{ path: string[] }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxy(req, path);
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxy(req, path);
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxy(req, path);
}
