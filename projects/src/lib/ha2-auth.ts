import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHmac } from "crypto";
import type { NextRequest, NextResponse } from "next/server";
import { getDbPool, ensureHa2Schema } from "@/lib/db";
import { getRedisClient } from "@/lib/redis";
import { ensureDemoMutualCrush } from "@/lib/ha2-crush-seed";

export const HA2_SESSION_COOKIE = "ha2_session";
const HA2_SESSION_PREFIX = "ha2:session:";
const HA2_SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

const HA2_TOKEN_SIGN_SECRET =
  process.env.HA2_TOKEN_SIGN_SECRET?.trim() || "ha2-token-sign-fallback-secret-change-me";

const SELF_CONTAINED_PREFIX = "H2S1.";

export const HA2_DEMO_USER_EMAIL = "111@111";
export const HA2_DEMO_USER_PASSWORD = "111111";
const HA2_DEMO_USER: Ha2User = {
  id: "ha2-demo-111",
  email: HA2_DEMO_USER_EMAIL,
  nickname: "演示用户",
  age: null,
  gender: null,
  profile: null,
};

declare global {
  // eslint-disable-next-line no-var
  var __ha2MemorySessions:
    | Map<string, { payload: Ha2SessionPayload; expireAt: number }>
    | undefined;
}
const MAX_MEMORY_SESSIONS = 512;
function getMemorySessions(): NonNullable<(typeof globalThis)["__ha2MemorySessions"]> {
  if (!globalThis.__ha2MemorySessions) {
    globalThis.__ha2MemorySessions = new Map();
  }
  return globalThis.__ha2MemorySessions;
}
function pruneMemorySessions(): void {
  const store = getMemorySessions();
  if (store.size <= MAX_MEMORY_SESSIONS) return;
  const now = Date.now();
  // Drop expired first
  for (const [k, v] of store) {
    if (v.expireAt < now) store.delete(k);
  }
  if (store.size > MAX_MEMORY_SESSIONS) {
    // FIFO drop oldest insertion order
    const dropCount = store.size - MAX_MEMORY_SESSIONS;
    let i = 0;
    for (const k of store.keys()) {
      if (i >= dropCount) break;
      store.delete(k);
      i++;
    }
  }
}

export interface Ha2User {
  id: string;
  email: string;
  nickname: string | null;
  age: number | null;
  gender: string | null;
  profile: Record<string, unknown> | null;
}

interface Ha2SessionPayload {
  token: string;
  userId: string;
  email: string;
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, expectedHash] = storedHash.split(":");
  if (!salt || !expectedHash) return false;
  const actualHash = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  return expected.length === actualHash.length && timingSafeEqual(expected, actualHash);
}

function normalizeUser(row: Record<string, unknown>): Ha2User {
  return {
    id: String(row.id),
    email: String(row.email),
    nickname: row.nickname ? String(row.nickname) : null,
    age: typeof row.age === "number" ? row.age : row.age == null ? null : Number(row.age),
    gender: row.gender ? String(row.gender) : null,
    profile: (row.profile as Record<string, unknown> | null) ?? null,
  };
}

export async function findHa2UserByEmail(email: string): Promise<(Ha2User & { passwordHash: string }) | null> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const result = await pool.query(
    `SELECT id, email, nickname, age, gender, profile, password_hash
     FROM ha2_users
     WHERE email = $1
     LIMIT 1`,
    [email.trim().toLowerCase()],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    ...normalizeUser(row),
    passwordHash: String(row.password_hash),
  };
}

export async function findHa2UserByIdentifier(
  identifier: string,
): Promise<(Ha2User & { passwordHash: string }) | null> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const normalized = identifier.trim();
  if (!normalized) return null;

  const result = await pool.query(
    `SELECT id, email, nickname, age, gender, profile, password_hash
     FROM ha2_users
     WHERE lower(email) = lower($1) OR nickname = $1
     LIMIT 1`,
    [normalized],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    ...normalizeUser(row),
    passwordHash: String(row.password_hash),
  };
}

export async function findHa2UserById(userId: string): Promise<Ha2User | null> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const result = await pool.query(
    `SELECT id, email, nickname, age, gender, profile
     FROM ha2_users
     WHERE id = $1
     LIMIT 1`,
    [userId],
  );
  const row = result.rows[0];
  return row ? normalizeUser(row) : null;
}

/**
 * Demo login returns an in-memory user that may not exist in ha2_users.
 * Profile/onboarding updates then hit UPDATE 0 rows (404) or fail hard.
 * Persist the row so PUT /profile and finish saves work for 111@111.
 */
export async function ensureHa2UserPersisted(user: Ha2User): Promise<Ha2User> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const existingById = await findHa2UserById(user.id);
  if (existingById) {
    await ensureDemoMutualCrush(existingById.id).catch((err) => {
      console.warn("[ha2-auth] ensureDemoMutualCrush skipped:", err);
    });
    return existingById;
  }

  const email = user.email.trim().toLowerCase();
  const byEmail = await findHa2UserByEmail(email);
  if (byEmail) {
    const normalized = {
      id: byEmail.id,
      email: byEmail.email,
      nickname: byEmail.nickname,
      age: byEmail.age,
      gender: byEmail.gender,
      profile: byEmail.profile,
    };
    await ensureDemoMutualCrush(normalized.id).catch((err) => {
      console.warn("[ha2-auth] ensureDemoMutualCrush skipped:", err);
    });
    return normalized;
  }

  const placeholderHash = hashPassword(`ha2-ensure-${randomUUID()}`);
  const result = await pool.query(
    `INSERT INTO ha2_users (id, email, password_hash, nickname, age, gender, profile)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
     ON CONFLICT (id) DO UPDATE SET updated_at = NOW()
     RETURNING id, email, nickname, age, gender, profile`,
    [
      user.id,
      email,
      placeholderHash,
      user.nickname,
      user.age,
      user.gender,
      JSON.stringify(user.profile ?? {}),
    ],
  );
  const created = normalizeUser(result.rows[0]);
  await ensureDemoMutualCrush(created.id).catch((err) => {
    console.warn("[ha2-auth] ensureDemoMutualCrush skipped:", err);
  });
  return created;
}

export async function createHa2User(
  email: string,
  password: string,
  city?: string | null,
): Promise<Ha2User> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const userId = randomUUID();
  const profile = city ? { city } : {};
  const result = await pool.query(
    `INSERT INTO ha2_users (id, email, password_hash, profile)
     VALUES ($1, $2, $3, $4::jsonb)
     RETURNING id, email, nickname, age, gender, profile`,
    [userId, email.trim().toLowerCase(), hashPassword(password), JSON.stringify(profile)],
  );
  return normalizeUser(result.rows[0]);
}

export async function saveHa2City(userId: string, city: string): Promise<Ha2User | null> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const result = await pool.query(
    `UPDATE ha2_users
     SET profile = COALESCE(profile, '{}'::jsonb) || jsonb_build_object('city', $2::text),
         updated_at = NOW()
     WHERE id = $1
     RETURNING id, email, nickname, age, gender, profile`,
    [userId, city],
  );
  return result.rows[0] ? normalizeUser(result.rows[0]) : null;
}

export async function verifyHa2User(identifier: string, password: string): Promise<Ha2User | null> {
  const normalized = (identifier || "").trim().toLowerCase();
  // Default demo user — enabled for onboarding/demo without having to register.
  if (
    (normalized === HA2_DEMO_USER_EMAIL || identifier.trim() === HA2_DEMO_USER_EMAIL) &&
    password === HA2_DEMO_USER_PASSWORD
  ) {
    return { ...HA2_DEMO_USER };
  }
  const user = await findHa2UserByIdentifier(identifier);
  if (!user) return null;
  if (!verifyPassword(password, user.passwordHash)) {
    return null;
  }
  return {
    id: user.id,
    email: user.email,
    nickname: user.nickname,
    age: user.age,
    gender: user.gender,
    profile: user.profile,
  };
}

export async function createHa2Session(user: Ha2User): Promise<string> {
  const random = `${randomUUID()}-${randomBytes(12).toString("hex")}`;
  const payload: Ha2SessionPayload = { token: random, userId: user.id, email: user.email };
  const redis = await getRedisClient().catch(() => null);
  if (redis && redis.isOpen) {
    await redis
      .set(`${HA2_SESSION_PREFIX}${random}`, JSON.stringify(payload), {
        EX: HA2_SESSION_TTL_SECONDS,
      })
      .catch(() => null);
  }
  if (!redis || !redis.isOpen) {
    const store = getMemorySessions();
    store.set(random, {
      payload,
      expireAt: Date.now() + HA2_SESSION_TTL_SECONDS * 1000,
    });
    pruneMemorySessions();
  }
  const encodedBody = Buffer.from(
    JSON.stringify({
      i: payload.userId,
      e: payload.email,
      t: random,
      c: Math.floor(Date.now() / 1000),
    }),
  ).toString("base64url");
  const signature = createHmac("sha256", HA2_TOKEN_SIGN_SECRET)
    .update(`${SELF_CONTAINED_PREFIX}${encodedBody}`)
    .digest("base64url")
    .slice(0, 16);
  return `${SELF_CONTAINED_PREFIX}${encodedBody}.${signature}`;
}

function unpackSelfContainedToken(token: string): Ha2SessionPayload | null {
  if (!token || !token.startsWith(SELF_CONTAINED_PREFIX)) return null;
  const rest = token.slice(SELF_CONTAINED_PREFIX.length);
  const dotIndex = rest.lastIndexOf(".");
  if (dotIndex < 0) return null;
  const encodedBody = rest.slice(0, dotIndex);
  const signature = rest.slice(dotIndex + 1);
  const expectedSignature = createHmac("sha256", HA2_TOKEN_SIGN_SECRET)
    .update(`${SELF_CONTAINED_PREFIX}${encodedBody}`)
    .digest("base64url")
    .slice(0, 16);
  if (expectedSignature !== signature) return null;
  try {
    const decoded = JSON.parse(
      Buffer.from(encodedBody, "base64url").toString("utf-8"),
    ) as {
      i?: string;
      e?: string;
      t?: string;
      c?: number;
    };
    if (!decoded.i || !decoded.e) return null;
    if (
      decoded.c &&
      Math.floor(Date.now() / 1000) - decoded.c > HA2_SESSION_TTL_SECONDS
    )
      return null;
    return {
      token: decoded.t || "",
      userId: decoded.i,
      email: decoded.e,
    };
  } catch {
    return null;
  }
}

/** Cookie (web) or Authorization Bearer / X-Ha2-Session (WeChat mini program). */
export function extractHa2SessionToken(request: NextRequest): string | null {
  const cookie = request.cookies.get(HA2_SESSION_COOKIE)?.value;
  if (cookie) return cookie;
  const auth = request.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) {
    const bearer = auth.slice(7).trim();
    if (bearer) return bearer;
  }
  const header = request.headers.get("x-ha2-session")?.trim();
  return header || null;
}

export async function resolveHa2UserFromRequest(request: NextRequest): Promise<Ha2User | null> {
  const rawToken = extractHa2SessionToken(request);
  if (!rawToken) return null;

  const selfPayload = unpackSelfContainedToken(rawToken);
  const innerToken = selfPayload?.token || rawToken;

  const redis = await getRedisClient().catch(() => null);
  let raw: string | null = null;
  if (redis && redis.isOpen) {
    raw = await redis.get(`${HA2_SESSION_PREFIX}${innerToken}`).catch(() => null);
  }
  if (!raw) {
    const store = getMemorySessions();
    const entry = store.get(innerToken);
    if (entry) {
      if (entry.expireAt < Date.now()) {
        store.delete(innerToken);
      } else {
        raw = JSON.stringify(entry.payload);
        entry.expireAt = Date.now() + HA2_SESSION_TTL_SECONDS * 1000;
      }
    }
  }
  if (!raw && selfPayload) {
    raw = JSON.stringify(selfPayload);
  }
  if (!raw) return null;
  try {
    const session = JSON.parse(raw) as Ha2SessionPayload;
    let user: Ha2User | null = null;
    if (
      session.email === HA2_DEMO_USER_EMAIL ||
      session.userId === HA2_DEMO_USER.id
    ) {
      // Prefer DB row so onboarding profile persists across sessions for 111@111.
      try {
        user =
          (await findHa2UserById(HA2_DEMO_USER.id)) ||
          (await findHa2UserByEmail(HA2_DEMO_USER_EMAIL).then((u) =>
            u
              ? {
                  id: u.id,
                  email: u.email,
                  nickname: u.nickname,
                  age: u.age,
                  gender: u.gender,
                  profile: u.profile,
                }
              : null,
          ));
      } catch {
        user = null;
      }
      if (!user) user = { ...HA2_DEMO_USER } as Ha2User;
    } else {
      user = await findHa2UserById(session.userId);
    }
    if (!user) {
      if (redis && redis.isOpen) await redis.del(`${HA2_SESSION_PREFIX}${innerToken}`).catch(() => null);
      const store = getMemorySessions();
      store.delete(innerToken);
      return null;
    }
    if (redis && redis.isOpen && selfPayload) {
      await redis
        .set(`${HA2_SESSION_PREFIX}${innerToken}`, JSON.stringify(selfPayload), {
          EX: HA2_SESSION_TTL_SECONDS,
        })
        .catch(() => null);
    }
    if (redis && redis.isOpen) {
      await redis
        .expire(`${HA2_SESSION_PREFIX}${innerToken}`, HA2_SESSION_TTL_SECONDS)
        .catch(() => null);
    }
    return user;
  } catch {
    if (redis && redis.isOpen) await redis.del(`${HA2_SESSION_PREFIX}${innerToken}`).catch(() => null);
    const store = getMemorySessions();
    store.delete(innerToken);
    return null;
  }
}

export async function destroyHa2Session(request: NextRequest): Promise<void> {
  const rawToken = extractHa2SessionToken(request);
  if (!rawToken) return;
  const selfPayload = unpackSelfContainedToken(rawToken);
  const innerToken = selfPayload?.token || rawToken;
  const redis = await getRedisClient().catch(() => null);
  if (redis && redis.isOpen) {
    await redis.del(`${HA2_SESSION_PREFIX}${innerToken}`).catch(() => null);
  }
  const store = getMemorySessions();
  store.delete(innerToken);
}

function cookieSecure(): boolean {
  // Production is served over HTTPS (yqchen.blog). Secure cookies are required for
  // reliable browser persistence on HTTPS origins.
  return (process.env.COZE_PROJECT_ENV || "").toUpperCase() === "PROD";
}

export function attachHa2SessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(HA2_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: HA2_SESSION_TTL_SECONDS,
  });
}

export function clearHa2SessionCookie(response: NextResponse): void {
  response.cookies.set(HA2_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: 0,
  });
}
