import { NextRequest, NextResponse } from "next/server";
import {
  attachHa2SessionCookie,
  clearHa2GuestSessionCookie,
  createHa2Session,
  createHa2User,
  destroyHa2GuestSession,
  findHa2UserByEmail,
  findHa2UserById,
  resolveHa2GuestFromRequest,
} from "@/lib/ha2-auth";
import { migrateGuestDataToUser } from "@/lib/guest-server";
import { normalizeCityName } from "@/lib/city";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { email?: string; password?: string; city?: unknown };
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";
    const city = normalizeCityName(body.city);

    if (!email || !password) {
      return NextResponse.json({ error: "请填写邮箱和密码" }, { status: 400 });
    }
    if (!city) {
      return NextResponse.json({ error: "请选择常住城市" }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "密码至少需要 6 个字符" }, { status: 400 });
    }

    const existing = await findHa2UserByEmail(email);
    if (existing) {
      return NextResponse.json({ error: "该邮箱已注册" }, { status: 409 });
    }

    let user = await createHa2User(email, password, city);
    const guest = await resolveHa2GuestFromRequest(request).catch(() => null);
    if (guest) {
      try {
        const migrated = await migrateGuestDataToUser(guest.id, user.id);
        if (migrated) {
          user = (await findHa2UserById(user.id)) ?? user;
        }
      } catch (migrateError) {
        console.warn("[ha2-auth/register] guest migration skipped:", migrateError);
      }
      await destroyHa2GuestSession(request).catch(() => undefined);
    }
    const token = await createHa2Session(user);
    const response = NextResponse.json({ session: { user }, token });
    attachHa2SessionCookie(response, token, request);
    if (guest) clearHa2GuestSessionCookie(response, request);
    return response;
  } catch (error) {
    console.error("[ha2-auth/register] POST error:", error);
    return NextResponse.json({ error: "注册失败，请稍后重试" }, { status: 500 });
  }
}
