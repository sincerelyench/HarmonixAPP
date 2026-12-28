import { NextRequest, NextResponse } from "next/server";
import { ensureHa2Schema, getDbPool } from "@/lib/db";
import { resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { normalizeCityName } from "@/lib/city";
import { todayDateKey } from "@/lib/today";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ReverseGeo = {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
};

async function reverseGeocode(
  latitude: number,
  longitude: number,
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const url =
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}` +
      `&longitude=${longitude}&localityLanguage=zh`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "user-agent": "Harmonix-AI/1.0" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as ReverseGeo | null;
    if (!data) return null;
    for (const candidate of [data.city, data.locality, data.principalSubdivision]) {
      if (typeof candidate !== "string") continue;
      const normalized = normalizeCityName(candidate);
      if (normalized) return normalized;
    }
    const fallback = (data.city || data.locality || data.principalSubdivision || "")
      .trim()
      .slice(0, 20);
    return fallback || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureHa2Schema();
    const user = await resolveHa2UserFromRequest(request);
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
    const body = (await request.json().catch(() => null)) as {
      latitude?: unknown;
      longitude?: unknown;
    } | null;
    const latitude = typeof body?.latitude === "number" ? body.latitude : NaN;
    const longitude = typeof body?.longitude === "number" ? body.longitude : NaN;
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180
    ) {
      return NextResponse.json({ error: "定位坐标无效" }, { status: 400 });
    }
    const city = await reverseGeocode(latitude, longitude);
    if (!city) {
      return NextResponse.json({ error: "暂时无法识别所在城市" }, { status: 502 });
    }
    const pool = getDbPool();
    await pool.query(
      `UPDATE ha2_users
       SET profile = COALESCE(profile, '{}'::jsonb) ||
           jsonb_build_object(
             'city', $2::text,
             'geo', jsonb_build_object('lat', $3::float8, 'lon', $4::float8)
           ),
           updated_at = NOW()
       WHERE id = $1`,
      [user.id, city, latitude, longitude],
    );
    // Invalidate today's cached brief so the next fetch uses the new city.
    await pool
      .query(`DELETE FROM ha2_daily_briefs WHERE user_id = $1 AND date_key = $2`, [
        user.id,
        todayDateKey(),
      ])
      .catch(() => undefined);
    return NextResponse.json({ city });
  } catch (error) {
    console.error("[today/location] POST", error);
    return NextResponse.json({ error: "保存定位失败" }, { status: 500 });
  }
}
