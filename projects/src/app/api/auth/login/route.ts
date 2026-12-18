import { NextRequest, NextResponse } from "next/server";
import {
  attachHa2SessionCookie,
  createHa2Session,
  ensureHa2UserPersisted,
  verifyHa2User,
} from "@/lib/ha2-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      login?: string;
      email?: string;
      password?: string;
    };
    const login = body.login?.trim() || body.email?.trim() || "";
    const password = body.password ?? "";

    if (!login || !password) {
      return NextResponse.json({ error: "请填写登录名和密码" }, { status: 400 });
    }

    const verified = await verifyHa2User(login, password);
    if (!verified) {
      return NextResponse.json({ error: "登录名或密码错误" }, { status: 401 });
    }

    // Persist demo / ephemeral users when DB is reachable; never block login on DB hiccups.
    // City is collected at register / profile only — returning login does not touch city.
    let user = verified;
    try {
      user = await ensureHa2UserPersisted(verified);
    } catch (persistErr) {
      console.warn("[ha2-auth/login] ensureHa2UserPersisted skipped:", persistErr);
    }

    const token = await createHa2Session(user);
    // `token` is for WeChat mini program / non-cookie clients; web still uses httpOnly cookie.
    const response = NextResponse.json({ session: { user }, token });
    attachHa2SessionCookie(response, token, request);
    return response;
  } catch (error) {
    console.error("[ha2-auth/login] POST error:", error);
    return NextResponse.json({ error: "登录失败，请稍后重试" }, { status: 500 });
  }
}
