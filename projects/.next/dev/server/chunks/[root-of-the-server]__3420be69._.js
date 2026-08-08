module.exports = [
"[externals]/next/dist/compiled/next-server/app-route-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-route-turbo.runtime.dev.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js"));

module.exports = mod;
}),
"[externals]/next/dist/compiled/@opentelemetry/api [external] (next/dist/compiled/@opentelemetry/api, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/compiled/@opentelemetry/api", () => require("next/dist/compiled/@opentelemetry/api"));

module.exports = mod;
}),
"[externals]/next/dist/compiled/next-server/app-page-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-page-turbo.runtime.dev.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/work-unit-async-storage.external.js [external] (next/dist/server/app-render/work-unit-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/work-unit-async-storage.external.js", () => require("next/dist/server/app-render/work-unit-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/work-async-storage.external.js [external] (next/dist/server/app-render/work-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/work-async-storage.external.js", () => require("next/dist/server/app-render/work-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/shared/lib/no-fallback-error.external.js [external] (next/dist/shared/lib/no-fallback-error.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/shared/lib/no-fallback-error.external.js", () => require("next/dist/shared/lib/no-fallback-error.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/after-task-async-storage.external.js [external] (next/dist/server/app-render/after-task-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/after-task-async-storage.external.js", () => require("next/dist/server/app-render/after-task-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/crypto [external] (crypto, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("crypto", () => require("crypto"));

module.exports = mod;
}),
"[externals]/fs [external] (fs, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("fs", () => require("fs"));

module.exports = mod;
}),
"[externals]/path [external] (path, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("path", () => require("path"));

module.exports = mod;
}),
"[externals]/os [external] (os, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("os", () => require("os"));

module.exports = mod;
}),
"[project]/src/lib/db.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

return __turbopack_context__.a(async (__turbopack_handle_async_dependencies__, __turbopack_async_result__) => { try {

__turbopack_context__.s([
    "ensureHa2Schema",
    ()=>ensureHa2Schema,
    "getDbPool",
    ()=>getDbPool
]);
var __TURBOPACK__imported__module__$5b$externals$5d2f$fs__$5b$external$5d$__$28$fs$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/fs [external] (fs, cjs)");
var __TURBOPACK__imported__module__$5b$externals$5d2f$path__$5b$external$5d$__$28$path$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/path [external] (path, cjs)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$dotenv$40$17$2e$2$2e$3$2f$node_modules$2f$dotenv$2f$lib$2f$main$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/dotenv@17.2.3/node_modules/dotenv/lib/main.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$externals$5d2f$pg__$5b$external$5d$__$28$pg$2c$__esm_import$2c$__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$pg$40$8$2e$17$2e$2$2f$node_modules$2f$pg$29$__ = __turbopack_context__.i("[externals]/pg [external] (pg, esm_import, [project]/node_modules/.pnpm/pg@8.17.2/node_modules/pg)");
var __turbopack_async_dependencies__ = __turbopack_handle_async_dependencies__([
    __TURBOPACK__imported__module__$5b$externals$5d2f$pg__$5b$external$5d$__$28$pg$2c$__esm_import$2c$__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$pg$40$8$2e$17$2e$2$2f$node_modules$2f$pg$29$__
]);
[__TURBOPACK__imported__module__$5b$externals$5d2f$pg__$5b$external$5d$__$28$pg$2c$__esm_import$2c$__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$pg$40$8$2e$17$2e$2$2f$node_modules$2f$pg$29$__] = __turbopack_async_dependencies__.then ? (await __turbopack_async_dependencies__)() : __turbopack_async_dependencies__;
;
;
;
;
let envLoaded = false;
function loadProjectEnv() {
    if (envLoaded) return;
    const candidates = [
        __TURBOPACK__imported__module__$5b$externals$5d2f$path__$5b$external$5d$__$28$path$2c$__cjs$29$__["default"].resolve(process.cwd(), ".env"),
        __TURBOPACK__imported__module__$5b$externals$5d2f$path__$5b$external$5d$__$28$path$2c$__cjs$29$__["default"].resolve(process.cwd(), "../.env")
    ];
    for (const envPath of candidates){
        if ((0, __TURBOPACK__imported__module__$5b$externals$5d2f$fs__$5b$external$5d$__$28$fs$2c$__cjs$29$__["existsSync"])(envPath)) {
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$dotenv$40$17$2e$2$2e$3$2f$node_modules$2f$dotenv$2f$lib$2f$main$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["config"])({
                path: envPath,
                override: false
            });
        }
    }
    envLoaded = true;
}
function normalizeDatabaseUrl(url) {
    return url.replace(/^postgresql\+asyncpg:\/\//, "postgresql://");
}
function getDbPool() {
    loadProjectEnv();
    if (!globalThis.__ha2Pool) {
        const databaseUrl = process.env.DATABASE_URL;
        if (!databaseUrl) {
            throw new Error("DATABASE_URL 未配置");
        }
        globalThis.__ha2Pool = new __TURBOPACK__imported__module__$5b$externals$5d2f$pg__$5b$external$5d$__$28$pg$2c$__esm_import$2c$__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$pg$40$8$2e$17$2e$2$2f$node_modules$2f$pg$29$__["Pool"]({
            connectionString: normalizeDatabaseUrl(databaseUrl),
            max: 10,
            idleTimeoutMillis: 30_000
        });
    }
    return globalThis.__ha2Pool;
}
async function ensureHa2Schema() {
    if (!globalThis.__ha2SchemaPromise) {
        globalThis.__ha2SchemaPromise = (async ()=>{
            const pool = getDbPool();
            await pool.query(`
        CREATE TABLE IF NOT EXISTS ha2_users (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          nickname TEXT,
          age INTEGER,
          gender TEXT,
          profile JSONB DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS ha2_onboarding_sessions (
          id TEXT PRIMARY KEY,
          user_id TEXT REFERENCES ha2_users(id) ON DELETE SET NULL,
          nickname TEXT,
          age INTEGER,
          gender TEXT,
          status TEXT NOT NULL DEFAULT 'in_progress',
          messages JSONB NOT NULL DEFAULT '[]'::jsonb,
          cognitive_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
          profile JSONB,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS ha2_onboarding_sessions_user_id_idx
          ON ha2_onboarding_sessions(user_id, created_at DESC);

        CREATE TABLE IF NOT EXISTS ha2_crushes (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          candidate_id TEXT NOT NULL,
          candidate_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
          status TEXT NOT NULL DEFAULT 'mutual',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE (user_id, candidate_id)
        );

        CREATE TABLE IF NOT EXISTS ha2_crush_conversations (
          id TEXT PRIMARY KEY,
          crush_id TEXT NOT NULL REFERENCES ha2_crushes(id) ON DELETE CASCADE,
          role TEXT NOT NULL,
          content TEXT NOT NULL,
          ai_tool TEXT,
          ai_message TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS ha2_crush_conversations_crush_id_idx
          ON ha2_crush_conversations(crush_id, created_at ASC);
      `);
        })();
    }
    await globalThis.__ha2SchemaPromise;
}
__turbopack_async_result__();
} catch(e) { __turbopack_async_result__(e); } }, false);}),
"[externals]/events [external] (events, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("events", () => require("events"));

module.exports = mod;
}),
"[externals]/net [external] (net, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("net", () => require("net"));

module.exports = mod;
}),
"[externals]/tls [external] (tls, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("tls", () => require("tls"));

module.exports = mod;
}),
"[externals]/string_decoder [external] (string_decoder, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("string_decoder", () => require("string_decoder"));

module.exports = mod;
}),
"[externals]/url [external] (url, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("url", () => require("url"));

module.exports = mod;
}),
"[externals]/util [external] (util, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("util", () => require("util"));

module.exports = mod;
}),
"[project]/src/lib/redis.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "getRedisClient",
    ()=>getRedisClient
]);
var __TURBOPACK__imported__module__$5b$externals$5d2f$fs__$5b$external$5d$__$28$fs$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/fs [external] (fs, cjs)");
var __TURBOPACK__imported__module__$5b$externals$5d2f$path__$5b$external$5d$__$28$path$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/path [external] (path, cjs)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$dotenv$40$17$2e$2$2e$3$2f$node_modules$2f$dotenv$2f$lib$2f$main$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/dotenv@17.2.3/node_modules/dotenv/lib/main.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$redis$40$4$2e$7$2e$1$2f$node_modules$2f$redis$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/redis@4.7.1/node_modules/redis/dist/index.js [app-route] (ecmascript)");
;
;
;
;
let envLoaded = false;
function loadProjectEnv() {
    if (envLoaded) return;
    const candidates = [
        __TURBOPACK__imported__module__$5b$externals$5d2f$path__$5b$external$5d$__$28$path$2c$__cjs$29$__["default"].resolve(process.cwd(), ".env"),
        __TURBOPACK__imported__module__$5b$externals$5d2f$path__$5b$external$5d$__$28$path$2c$__cjs$29$__["default"].resolve(process.cwd(), "../.env")
    ];
    for (const envPath of candidates){
        if ((0, __TURBOPACK__imported__module__$5b$externals$5d2f$fs__$5b$external$5d$__$28$fs$2c$__cjs$29$__["existsSync"])(envPath)) {
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$dotenv$40$17$2e$2$2e$3$2f$node_modules$2f$dotenv$2f$lib$2f$main$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["config"])({
                path: envPath,
                override: false
            });
        }
    }
    envLoaded = true;
}
async function getRedisClient() {
    loadProjectEnv();
    if (globalThis.__ha2Redis?.isOpen) {
        return globalThis.__ha2Redis;
    }
    if (!globalThis.__ha2RedisConnectPromise) {
        const redisUrl = process.env.REDIS_URL;
        if (!redisUrl) {
            throw new Error("REDIS_URL 未配置");
        }
        const client = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$redis$40$4$2e$7$2e$1$2f$node_modules$2f$redis$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["createClient"])({
            url: redisUrl
        });
        client.on("error", (error)=>{
            console.error("[ha2-redis] error", error);
        });
        globalThis.__ha2RedisConnectPromise = client.connect().then(()=>{
            globalThis.__ha2Redis = client;
            return client;
        });
    }
    return globalThis.__ha2RedisConnectPromise;
}
}),
"[project]/src/lib/ha2-auth.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

return __turbopack_context__.a(async (__turbopack_handle_async_dependencies__, __turbopack_async_result__) => { try {

__turbopack_context__.s([
    "HA2_SESSION_COOKIE",
    ()=>HA2_SESSION_COOKIE,
    "attachHa2SessionCookie",
    ()=>attachHa2SessionCookie,
    "clearHa2SessionCookie",
    ()=>clearHa2SessionCookie,
    "createHa2Session",
    ()=>createHa2Session,
    "createHa2User",
    ()=>createHa2User,
    "destroyHa2Session",
    ()=>destroyHa2Session,
    "findHa2UserByEmail",
    ()=>findHa2UserByEmail,
    "findHa2UserById",
    ()=>findHa2UserById,
    "resolveHa2UserFromRequest",
    ()=>resolveHa2UserFromRequest,
    "verifyHa2User",
    ()=>verifyHa2User
]);
var __TURBOPACK__imported__module__$5b$externals$5d2f$crypto__$5b$external$5d$__$28$crypto$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/crypto [external] (crypto, cjs)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/db.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$redis$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/redis.ts [app-route] (ecmascript)");
var __turbopack_async_dependencies__ = __turbopack_handle_async_dependencies__([
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__
]);
[__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__] = __turbopack_async_dependencies__.then ? (await __turbopack_async_dependencies__)() : __turbopack_async_dependencies__;
;
;
;
const HA2_SESSION_COOKIE = "ha2_session";
const HA2_SESSION_PREFIX = "ha2:session:";
const HA2_SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
function hashPassword(password) {
    const salt = (0, __TURBOPACK__imported__module__$5b$externals$5d2f$crypto__$5b$external$5d$__$28$crypto$2c$__cjs$29$__["randomBytes"])(16).toString("hex");
    const hash = (0, __TURBOPACK__imported__module__$5b$externals$5d2f$crypto__$5b$external$5d$__$28$crypto$2c$__cjs$29$__["scryptSync"])(password, salt, 64).toString("hex");
    return `${salt}:${hash}`;
}
function verifyPassword(password, storedHash) {
    const [salt, expectedHash] = storedHash.split(":");
    if (!salt || !expectedHash) return false;
    const actualHash = (0, __TURBOPACK__imported__module__$5b$externals$5d2f$crypto__$5b$external$5d$__$28$crypto$2c$__cjs$29$__["scryptSync"])(password, salt, 64);
    const expected = Buffer.from(expectedHash, "hex");
    return expected.length === actualHash.length && (0, __TURBOPACK__imported__module__$5b$externals$5d2f$crypto__$5b$external$5d$__$28$crypto$2c$__cjs$29$__["timingSafeEqual"])(expected, actualHash);
}
function normalizeUser(row) {
    return {
        id: String(row.id),
        email: String(row.email),
        nickname: row.nickname ? String(row.nickname) : null,
        age: typeof row.age === "number" ? row.age : row.age == null ? null : Number(row.age),
        gender: row.gender ? String(row.gender) : null,
        profile: row.profile ?? null
    };
}
async function findHa2UserByEmail(email) {
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ensureHa2Schema"])();
    const pool = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getDbPool"])();
    const result = await pool.query(`SELECT id, email, nickname, age, gender, profile, password_hash
     FROM ha2_users
     WHERE email = $1
     LIMIT 1`, [
        email.trim().toLowerCase()
    ]);
    const row = result.rows[0];
    if (!row) return null;
    return {
        ...normalizeUser(row),
        passwordHash: String(row.password_hash)
    };
}
async function findHa2UserById(userId) {
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ensureHa2Schema"])();
    const pool = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getDbPool"])();
    const result = await pool.query(`SELECT id, email, nickname, age, gender, profile
     FROM ha2_users
     WHERE id = $1
     LIMIT 1`, [
        userId
    ]);
    const row = result.rows[0];
    return row ? normalizeUser(row) : null;
}
async function createHa2User(email, password) {
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ensureHa2Schema"])();
    const pool = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getDbPool"])();
    const userId = (0, __TURBOPACK__imported__module__$5b$externals$5d2f$crypto__$5b$external$5d$__$28$crypto$2c$__cjs$29$__["randomUUID"])();
    const result = await pool.query(`INSERT INTO ha2_users (id, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, email, nickname, age, gender, profile`, [
        userId,
        email.trim().toLowerCase(),
        hashPassword(password)
    ]);
    return normalizeUser(result.rows[0]);
}
async function verifyHa2User(email, password) {
    const user = await findHa2UserByEmail(email);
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
        profile: user.profile
    };
}
async function createHa2Session(user) {
    const redis = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$redis$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getRedisClient"])();
    const token = `${(0, __TURBOPACK__imported__module__$5b$externals$5d2f$crypto__$5b$external$5d$__$28$crypto$2c$__cjs$29$__["randomUUID"])()}-${(0, __TURBOPACK__imported__module__$5b$externals$5d2f$crypto__$5b$external$5d$__$28$crypto$2c$__cjs$29$__["randomBytes"])(12).toString("hex")}`;
    const payload = {
        token,
        userId: user.id,
        email: user.email
    };
    await redis.set(`${HA2_SESSION_PREFIX}${token}`, JSON.stringify(payload), {
        EX: HA2_SESSION_TTL_SECONDS
    });
    return token;
}
async function resolveHa2UserFromRequest(request) {
    const token = request.cookies.get(HA2_SESSION_COOKIE)?.value;
    if (!token) return null;
    const redis = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$redis$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getRedisClient"])();
    const raw = await redis.get(`${HA2_SESSION_PREFIX}${token}`);
    if (!raw) return null;
    try {
        const session = JSON.parse(raw);
        const user = await findHa2UserById(session.userId);
        if (!user) {
            await redis.del(`${HA2_SESSION_PREFIX}${token}`);
            return null;
        }
        await redis.expire(`${HA2_SESSION_PREFIX}${token}`, HA2_SESSION_TTL_SECONDS);
        return user;
    } catch  {
        await redis.del(`${HA2_SESSION_PREFIX}${token}`);
        return null;
    }
}
async function destroyHa2Session(request) {
    const token = request.cookies.get(HA2_SESSION_COOKIE)?.value;
    if (!token) return;
    const redis = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$redis$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getRedisClient"])();
    await redis.del(`${HA2_SESSION_PREFIX}${token}`);
}
function attachHa2SessionCookie(response, token) {
    response.cookies.set(HA2_SESSION_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        path: "/",
        maxAge: HA2_SESSION_TTL_SECONDS
    });
}
function clearHa2SessionCookie(response) {
    response.cookies.set(HA2_SESSION_COOKIE, "", {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        path: "/",
        maxAge: 0
    });
}
__turbopack_async_result__();
} catch(e) { __turbopack_async_result__(e); } }, false);}),
"[project]/src/app/api/onboarding/save/route.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

return __turbopack_context__.a(async (__turbopack_handle_async_dependencies__, __turbopack_async_result__) => { try {

__turbopack_context__.s([
    "GET",
    ()=>GET,
    "POST",
    ()=>POST,
    "dynamic",
    ()=>dynamic,
    "runtime",
    ()=>runtime
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/server.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$externals$5d2f$crypto__$5b$external$5d$__$28$crypto$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/crypto [external] (crypto, cjs)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/db.ts [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$ha2$2d$auth$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/ha2-auth.ts [app-route] (ecmascript)");
var __turbopack_async_dependencies__ = __turbopack_handle_async_dependencies__([
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__,
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$ha2$2d$auth$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__
]);
[__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$ha2$2d$auth$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__] = __turbopack_async_dependencies__.then ? (await __turbopack_async_dependencies__)() : __turbopack_async_dependencies__;
;
;
;
;
const dynamic = "force-dynamic";
const runtime = "nodejs";
async function POST(request) {
    try {
        await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ensureHa2Schema"])();
        const pool = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getDbPool"])();
        const currentUser = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$ha2$2d$auth$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["resolveHa2UserFromRequest"])(request);
        const body = await request.json();
        // GET 只需要 sessionId
        if (body.action === "get") {
            const id = body.id;
            if (!id) {
                return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                    error: "缺少 sessionId"
                }, {
                    status: 400
                });
            }
            const result = await pool.query(`SELECT id, nickname, age, gender, status, messages, profile, created_at, updated_at
         FROM ha2_onboarding_sessions
         WHERE id = $1
         LIMIT 1`, [
                id
            ]);
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                session: result.rows[0] ?? null
            });
        }
        const profile = body.profile ?? {};
        const nickname = profile.nickname ?? body.nickname;
        const age = profile.age ?? body.age;
        const gender = profile.gender ?? body.gender;
        if (!nickname || !age || !gender) {
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                error: "nickname/age/gender 必填"
            }, {
                status: 400
            });
        }
        const isFinish = body.action === "finish";
        const isUpdate = !!body.id || body.action === "update";
        const updatePayload = {
            userId: currentUser?.id ?? null,
            nickname,
            age: Number(age),
            gender,
            status: isFinish ? "completed" : body.status ?? "in_progress",
            messages: body.messages ?? [],
            cognitiveCards: body.cognitiveCards ?? [],
            profile: body.summary ?? null
        };
        if (updatePayload.userId) {
            await pool.query(`UPDATE ha2_users
         SET nickname = COALESCE($2, nickname),
             age = COALESCE($3, age),
             gender = COALESCE($4, gender),
             profile = COALESCE($5::jsonb, profile),
             updated_at = NOW()
         WHERE id = $1`, [
                updatePayload.userId,
                updatePayload.nickname,
                updatePayload.age,
                updatePayload.gender,
                updatePayload.profile ? JSON.stringify(updatePayload.profile) : null
            ]);
        }
        if (isUpdate && body.id) {
            await pool.query(`UPDATE ha2_onboarding_sessions
         SET user_id = COALESCE($2, user_id),
             nickname = $3,
             age = $4,
             gender = $5,
             status = $6,
             messages = $7::jsonb,
             cognitive_cards = $8::jsonb,
             profile = $9::jsonb,
             updated_at = NOW()
         WHERE id = $1`, [
                body.id,
                updatePayload.userId,
                updatePayload.nickname,
                updatePayload.age,
                updatePayload.gender,
                updatePayload.status,
                JSON.stringify(updatePayload.messages),
                JSON.stringify(updatePayload.cognitiveCards),
                JSON.stringify(updatePayload.profile)
            ]);
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                id: body.id
            });
        }
        // 新建
        const sessionId = (0, __TURBOPACK__imported__module__$5b$externals$5d2f$crypto__$5b$external$5d$__$28$crypto$2c$__cjs$29$__["randomUUID"])();
        await pool.query(`INSERT INTO ha2_onboarding_sessions
        (id, user_id, nickname, age, gender, status, messages, cognitive_cards, profile)
       VALUES
        ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb)`, [
            sessionId,
            updatePayload.userId,
            updatePayload.nickname,
            updatePayload.age,
            updatePayload.gender,
            updatePayload.status,
            JSON.stringify(updatePayload.messages),
            JSON.stringify(updatePayload.cognitiveCards),
            JSON.stringify(updatePayload.profile)
        ]);
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            id: sessionId
        });
    } catch (err) {
        const msg = err instanceof Error ? err.message : "未知错误";
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            error: msg
        }, {
            status: 500
        });
    }
}
async function GET(request) {
    try {
        await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ensureHa2Schema"])();
        const pool = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getDbPool"])();
        const currentUser = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$ha2$2d$auth$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["resolveHa2UserFromRequest"])(request);
        const id = request.nextUrl.searchParams.get("id");
        if (!id) {
            const result = currentUser ? await pool.query(`SELECT id, nickname, age, gender, status, created_at, updated_at
             FROM ha2_onboarding_sessions
             WHERE user_id = $1
             ORDER BY created_at DESC
             LIMIT 20`, [
                currentUser.id
            ]) : await pool.query(`SELECT id, nickname, age, gender, status, created_at, updated_at
             FROM ha2_onboarding_sessions
             ORDER BY created_at DESC
             LIMIT 20`);
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                sessions: result.rows
            });
        }
        const result = await pool.query(`SELECT id, user_id, nickname, age, gender, status, messages, cognitive_cards, profile, created_at, updated_at
       FROM ha2_onboarding_sessions
       WHERE id = $1
       LIMIT 1`, [
            id
        ]);
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            session: result.rows[0] ?? null
        });
    } catch (err) {
        const msg = err instanceof Error ? err.message : "未知错误";
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            error: msg
        }, {
            status: 500
        });
    }
}
__turbopack_async_result__();
} catch(e) { __turbopack_async_result__(e); } }, false);}),
];

//# sourceMappingURL=%5Broot-of-the-server%5D__3420be69._.js.map