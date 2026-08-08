import { NextRequest, NextResponse } from "next/server";
import { resolveHa2UserFromRequest } from "@/lib/ha2-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const user = await resolveHa2UserFromRequest(request);
    return NextResponse.json({ session: user ? { user } : null });
  } catch (error) {
    console.error("[ha2-auth/session] GET error:", error);
    return NextResponse.json({ session: null }, { status: 200 });
  }
}
