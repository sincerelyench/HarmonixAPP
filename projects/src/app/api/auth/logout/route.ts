import { NextRequest, NextResponse } from "next/server";
import {
  clearHa2GuestSessionCookie,
  clearHa2SessionCookie,
  destroyHa2GuestSession,
  destroyHa2Session,
} from "@/lib/ha2-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await destroyHa2Session(request);
    await destroyHa2GuestSession(request);
    const response = NextResponse.json({ success: true });
    clearHa2SessionCookie(response, request);
    clearHa2GuestSessionCookie(response, request);
    return response;
  } catch (error) {
    console.error("[ha2-auth/logout] POST error:", error);
    const response = NextResponse.json({ success: true });
    clearHa2SessionCookie(response, request);
    clearHa2GuestSessionCookie(response, request);
    return response;
  }
}
