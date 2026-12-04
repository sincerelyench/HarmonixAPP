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

async function proxy(req: NextRequest, pathParts: string[]) {
  const base = upstreamBase();
  const suffix = pathParts.map(encodeURIComponent).join("/");
  const url = new URL(req.url);
  const target = `${base}/${suffix}${url.search}`;

  const headers = new Headers();
  const auth = req.headers.get("authorization");
  const contentType = req.headers.get("content-type");
  if (auth) headers.set("authorization", auth);
  if (contentType) headers.set("content-type", contentType);
  headers.set("accept", req.headers.get("accept") || "*/*");

  const init: RequestInit = {
    method: req.method,
    headers,
    duplex: "half",
  } as RequestInit;

  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = req.body;
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, init);
  } catch (err) {
    return NextResponse.json(
      {
        code: "UPSTREAM_UNREACHABLE",
        message: "无法连接 Harmonix API",
        detail: err instanceof Error ? err.message : String(err),
      },
      { status: 503 },
    );
  }

  const outHeaders = new Headers();
  const pass = ["content-type", "cache-control", "x-accel-buffering"];
  for (const key of pass) {
    const v = upstream.headers.get(key);
    if (v) outHeaders.set(key, v);
  }

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: outHeaders,
  });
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

export async function PUT(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxy(req, path);
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxy(req, path);
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxy(req, path);
}
