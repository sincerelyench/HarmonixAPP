import { NextRequest, NextResponse } from "next/server";
import {
  attachHa2GuestSessionCookie,
  createHa2GuestUser,
  createHa2Session,
  resolveHa2UserFromRequest,
} from "@/lib/ha2-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Pre-registration visitor session: reuse existing session, else create a guest user. */
export async function POST(request: NextRequest) {
  try {
    const existing = await resolveHa2UserFromRequest(request);
    if (existing) {
      return NextResponse.json({ session: { user: existing } });
    }
    const user = await createHa2GuestUser();
    const token = await createHa2Session(user);
    const response = NextResponse.json({ session: { user } });
    attachHa2GuestSessionCookie(response, token, request);
    return response;
  } catch (error) {
    console.error("[ha2-auth/guest] POST error:", error);
    return NextResponse.json({ error: "无法开始体验，请稍后重试" }, { status: 500 });
  }
}
