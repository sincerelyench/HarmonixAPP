import { NextRequest, NextResponse } from "next/server";
import {
  clearHa2SessionCookie,
  destroyHa2Session,
} from "@/lib/ha2-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await destroyHa2Session(request);
    const response = NextResponse.json({ success: true });
    clearHa2SessionCookie(response, request);
    return response;
  } catch (error) {
    console.error("[ha2-auth/logout] POST error:", error);
    const response = NextResponse.json({ success: true });
    clearHa2SessionCookie(response, request);
    return response;
  }
}
