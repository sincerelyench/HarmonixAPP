(globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push(["chunks/[root-of-the-server]__35aeda8e._.js",
"[externals]/node:buffer [external] (node:buffer, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("node:buffer", () => require("node:buffer"));

module.exports = mod;
}),
"[externals]/node:async_hooks [external] (node:async_hooks, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("node:async_hooks", () => require("node:async_hooks"));

module.exports = mod;
}),
"[project]/ [middleware-edge] (unsupported edge import 'crypto', ecmascript)", ((__turbopack_context__, module, exports) => {

__turbopack_context__.n(__import_unsupported(`crypto`));
}),
"[project]/ [middleware-edge] (unsupported edge import 'fs', ecmascript)", ((__turbopack_context__, module, exports) => {

__turbopack_context__.n(__import_unsupported(`fs`));
}),
"[project]/ [middleware-edge] (unsupported edge import 'path', ecmascript)", ((__turbopack_context__, module, exports) => {

__turbopack_context__.n(__import_unsupported(`path`));
}),
"[project]/ [middleware-edge] (unsupported edge import 'os', ecmascript)", ((__turbopack_context__, module, exports) => {

__turbopack_context__.n(__import_unsupported(`os`));
}),
"[externals]/node:events [external] (node:events, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("node:events", () => require("node:events"));

module.exports = mod;
}),
"[externals]/node:util [external] (node:util, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("node:util", () => require("node:util"));

module.exports = mod;
}),
"[project]/ [middleware-edge] (unsupported edge import 'dns', ecmascript)", ((__turbopack_context__, module, exports) => {

__turbopack_context__.n(__import_unsupported(`dns`));
}),
"[project]/ [middleware-edge] (unsupported edge import 'process', ecmascript)", ((__turbopack_context__, module, exports) => {

__turbopack_context__.n(__import_unsupported(`process`));
}),
"[project]/ [middleware-edge] (unsupported edge import 'net', ecmascript)", ((__turbopack_context__, module, exports) => {

__turbopack_context__.n(__import_unsupported(`net`));
}),
"[project]/ [middleware-edge] (unsupported edge import 'tls', ecmascript)", ((__turbopack_context__, module, exports) => {

__turbopack_context__.n(__import_unsupported(`tls`));
}),
"[project]/ [middleware-edge] (unsupported edge import 'stream', ecmascript)", ((__turbopack_context__, module, exports) => {

__turbopack_context__.n(__import_unsupported(`stream`));
}),
"[project]/ [middleware-edge] (unsupported edge import 'string_decoder', ecmascript)", ((__turbopack_context__, module, exports) => {

__turbopack_context__.n(__import_unsupported(`string_decoder`));
}),
"[project]/src/lib/db.ts [middleware-edge] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "ensureHa2Schema",
    ()=>ensureHa2Schema,
    "getDbPool",
    ()=>getDbPool
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$fs$272c$__ecmascript$29$__ = __turbopack_context__.i("[project]/ [middleware-edge] (unsupported edge import 'fs', ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$path$272c$__ecmascript$29$__ = __turbopack_context__.i("[project]/ [middleware-edge] (unsupported edge import 'path', ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$dotenv$40$17$2e$2$2e$3$2f$node_modules$2f$dotenv$2f$lib$2f$main$2e$js__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/dotenv@17.2.3/node_modules/dotenv/lib/main.js [middleware-edge] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$pg$40$8$2e$17$2e$2$2f$node_modules$2f$pg$2f$esm$2f$index$2e$mjs__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/pg@8.17.2/node_modules/pg/esm/index.mjs [middleware-edge] (ecmascript)");
;
;
;
;
let envLoaded = false;
function loadProjectEnv() {
    if (envLoaded) return;
    const candidates = [
        __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$path$272c$__ecmascript$29$__["default"].resolve(process.cwd(), ".env"),
        __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$path$272c$__ecmascript$29$__["default"].resolve(process.cwd(), "../.env")
    ];
    for (const envPath of candidates){
        if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$fs$272c$__ecmascript$29$__["existsSync"])(envPath)) {
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$dotenv$40$17$2e$2$2e$3$2f$node_modules$2f$dotenv$2f$lib$2f$main$2e$js__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["config"])({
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
        globalThis.__ha2Pool = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$pg$40$8$2e$17$2e$2$2f$node_modules$2f$pg$2f$esm$2f$index$2e$mjs__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["Pool"]({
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
}),
"[project]/src/lib/redis.ts [middleware-edge] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "getRedisClient",
    ()=>getRedisClient
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$fs$272c$__ecmascript$29$__ = __turbopack_context__.i("[project]/ [middleware-edge] (unsupported edge import 'fs', ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$path$272c$__ecmascript$29$__ = __turbopack_context__.i("[project]/ [middleware-edge] (unsupported edge import 'path', ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$dotenv$40$17$2e$2$2e$3$2f$node_modules$2f$dotenv$2f$lib$2f$main$2e$js__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/dotenv@17.2.3/node_modules/dotenv/lib/main.js [middleware-edge] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$redis$40$4$2e$7$2e$1$2f$node_modules$2f$redis$2f$dist$2f$index$2e$js__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/redis@4.7.1/node_modules/redis/dist/index.js [middleware-edge] (ecmascript)");
;
;
;
;
const REDIS_UNAVAILABLE_BACKOFF_MS = 5 * 60 * 1000;
let envLoaded = false;
function loadProjectEnv() {
    if (envLoaded) return;
    const candidates = [
        __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$path$272c$__ecmascript$29$__["default"].resolve(process.cwd(), ".env"),
        __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$path$272c$__ecmascript$29$__["default"].resolve(process.cwd(), "../.env")
    ];
    for (const envPath of candidates){
        if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$fs$272c$__ecmascript$29$__["existsSync"])(envPath)) {
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$dotenv$40$17$2e$2$2e$3$2f$node_modules$2f$dotenv$2f$lib$2f$main$2e$js__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["config"])({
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
    if (globalThis.__ha2RedisUnavailableUntil && globalThis.__ha2RedisUnavailableUntil > Date.now()) {
        return null;
    }
    if (!globalThis.__ha2RedisConnectPromise) {
        const redisUrl = process.env.REDIS_URL;
        if (!redisUrl) {
            globalThis.__ha2RedisUnavailableUntil = Date.now() + REDIS_UNAVAILABLE_BACKOFF_MS;
            return null;
        }
        const client = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$redis$40$4$2e$7$2e$1$2f$node_modules$2f$redis$2f$dist$2f$index$2e$js__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["createClient"])({
            url: redisUrl,
            socket: {
                connectTimeout: 1500,
                reconnectStrategy: false
            }
        });
        client.on("error", ()=>{
        // silence flood errors; caller will fallback to in-memory when client is not open
        });
        globalThis.__ha2RedisConnectPromise = client.connect().then(()=>{
            globalThis.__ha2Redis = client;
            globalThis.__ha2RedisUnavailableUntil = undefined;
            return client;
        }).catch(()=>{
            globalThis.__ha2RedisConnectPromise = undefined;
            globalThis.__ha2RedisUnavailableUntil = Date.now() + REDIS_UNAVAILABLE_BACKOFF_MS;
            return null;
        });
    }
    return await globalThis.__ha2RedisConnectPromise ?? null;
}
}),
"[project]/src/lib/ha2-auth.ts [middleware-edge] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "HA2_DEMO_USER_EMAIL",
    ()=>HA2_DEMO_USER_EMAIL,
    "HA2_DEMO_USER_PASSWORD",
    ()=>HA2_DEMO_USER_PASSWORD,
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
    "findHa2UserByIdentifier",
    ()=>findHa2UserByIdentifier,
    "resolveHa2UserFromRequest",
    ()=>resolveHa2UserFromRequest,
    "verifyHa2User",
    ()=>verifyHa2User
]);
var __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$buffer__$5b$external$5d$__$28$node$3a$buffer$2c$__cjs$29$__ = /*#__PURE__*/ __turbopack_context__.i("[externals]/node:buffer [external] (node:buffer, cjs)");
var __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$crypto$272c$__ecmascript$29$__ = __turbopack_context__.i("[project]/ [middleware-edge] (unsupported edge import 'crypto', ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/db.ts [middleware-edge] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$redis$2e$ts__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/redis.ts [middleware-edge] (ecmascript)");
;
;
;
const HA2_SESSION_COOKIE = "ha2_session";
const HA2_SESSION_PREFIX = "ha2:session:";
const HA2_SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
const HA2_TOKEN_SIGN_SECRET = process.env.HA2_TOKEN_SIGN_SECRET?.trim() || "ha2-token-sign-fallback-secret-change-me";
const SELF_CONTAINED_PREFIX = "H2S1.";
const HA2_DEMO_USER_EMAIL = "111@111";
const HA2_DEMO_USER_PASSWORD = "111111";
const HA2_DEMO_USER = {
    id: "ha2-demo-111",
    email: HA2_DEMO_USER_EMAIL,
    nickname: "演示用户",
    age: null,
    gender: null,
    profile: null
};
const MAX_MEMORY_SESSIONS = 512;
function getMemorySessions() {
    if (!globalThis.__ha2MemorySessions) {
        globalThis.__ha2MemorySessions = new Map();
    }
    return globalThis.__ha2MemorySessions;
}
function pruneMemorySessions() {
    const store = getMemorySessions();
    if (store.size <= MAX_MEMORY_SESSIONS) return;
    const now = Date.now();
    // Drop expired first
    for (const [k, v] of store){
        if (v.expireAt < now) store.delete(k);
    }
    if (store.size > MAX_MEMORY_SESSIONS) {
        // FIFO drop oldest insertion order
        const dropCount = store.size - MAX_MEMORY_SESSIONS;
        let i = 0;
        for (const k of store.keys()){
            if (i >= dropCount) break;
            store.delete(k);
            i++;
        }
    }
}
function hashPassword(password) {
    const salt = (0, __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$crypto$272c$__ecmascript$29$__["randomBytes"])(16).toString("hex");
    const hash = (0, __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$crypto$272c$__ecmascript$29$__["scryptSync"])(password, salt, 64).toString("hex");
    return `${salt}:${hash}`;
}
function verifyPassword(password, storedHash) {
    const [salt, expectedHash] = storedHash.split(":");
    if (!salt || !expectedHash) return false;
    const actualHash = (0, __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$crypto$272c$__ecmascript$29$__["scryptSync"])(password, salt, 64);
    const expected = __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$buffer__$5b$external$5d$__$28$node$3a$buffer$2c$__cjs$29$__["Buffer"].from(expectedHash, "hex");
    return expected.length === actualHash.length && (0, __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$crypto$272c$__ecmascript$29$__["timingSafeEqual"])(expected, actualHash);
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
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["ensureHa2Schema"])();
    const pool = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["getDbPool"])();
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
async function findHa2UserByIdentifier(identifier) {
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["ensureHa2Schema"])();
    const pool = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["getDbPool"])();
    const normalized = identifier.trim();
    if (!normalized) return null;
    const result = await pool.query(`SELECT id, email, nickname, age, gender, profile, password_hash
     FROM ha2_users
     WHERE lower(email) = lower($1) OR nickname = $1
     LIMIT 1`, [
        normalized
    ]);
    const row = result.rows[0];
    if (!row) return null;
    return {
        ...normalizeUser(row),
        passwordHash: String(row.password_hash)
    };
}
async function findHa2UserById(userId) {
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["ensureHa2Schema"])();
    const pool = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["getDbPool"])();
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
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["ensureHa2Schema"])();
    const pool = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$db$2e$ts__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["getDbPool"])();
    const userId = (0, __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$crypto$272c$__ecmascript$29$__["randomUUID"])();
    const result = await pool.query(`INSERT INTO ha2_users (id, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, email, nickname, age, gender, profile`, [
        userId,
        email.trim().toLowerCase(),
        hashPassword(password)
    ]);
    return normalizeUser(result.rows[0]);
}
async function verifyHa2User(identifier, password) {
    const normalized = (identifier || "").trim().toLowerCase();
    // Default demo user — enabled for onboarding/demo without having to register.
    if ((normalized === HA2_DEMO_USER_EMAIL || identifier.trim() === HA2_DEMO_USER_EMAIL) && password === HA2_DEMO_USER_PASSWORD) {
        return {
            ...HA2_DEMO_USER
        };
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
        profile: user.profile
    };
}
async function createHa2Session(user) {
    const random = `${(0, __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$crypto$272c$__ecmascript$29$__["randomUUID"])()}-${(0, __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$crypto$272c$__ecmascript$29$__["randomBytes"])(12).toString("hex")}`;
    const payload = {
        token: random,
        userId: user.id,
        email: user.email
    };
    const redis = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$redis$2e$ts__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["getRedisClient"])().catch(()=>null);
    if (redis && redis.isOpen) {
        await redis.set(`${HA2_SESSION_PREFIX}${random}`, JSON.stringify(payload), {
            EX: HA2_SESSION_TTL_SECONDS
        }).catch(()=>null);
    }
    if (!redis || !redis.isOpen) {
        const store = getMemorySessions();
        store.set(random, {
            payload,
            expireAt: Date.now() + HA2_SESSION_TTL_SECONDS * 1000
        });
        pruneMemorySessions();
    }
    const encodedBody = __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$buffer__$5b$external$5d$__$28$node$3a$buffer$2c$__cjs$29$__["Buffer"].from(JSON.stringify({
        i: payload.userId,
        e: payload.email,
        t: random,
        c: Math.floor(Date.now() / 1000)
    })).toString("base64url");
    const signature = (0, __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$crypto$272c$__ecmascript$29$__["createHmac"])("sha256", HA2_TOKEN_SIGN_SECRET).update(`${SELF_CONTAINED_PREFIX}${encodedBody}`).digest("base64url").slice(0, 16);
    return `${SELF_CONTAINED_PREFIX}${encodedBody}.${signature}`;
}
function unpackSelfContainedToken(token) {
    if (!token || !token.startsWith(SELF_CONTAINED_PREFIX)) return null;
    const rest = token.slice(SELF_CONTAINED_PREFIX.length);
    const dotIndex = rest.lastIndexOf(".");
    if (dotIndex < 0) return null;
    const encodedBody = rest.slice(0, dotIndex);
    const signature = rest.slice(dotIndex + 1);
    const expectedSignature = (0, __TURBOPACK__imported__module__$5b$project$5d2f$__$5b$middleware$2d$edge$5d$__$28$unsupported__edge__import__$27$crypto$272c$__ecmascript$29$__["createHmac"])("sha256", HA2_TOKEN_SIGN_SECRET).update(`${SELF_CONTAINED_PREFIX}${encodedBody}`).digest("base64url").slice(0, 16);
    if (expectedSignature !== signature) return null;
    try {
        const decoded = JSON.parse(__TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$buffer__$5b$external$5d$__$28$node$3a$buffer$2c$__cjs$29$__["Buffer"].from(encodedBody, "base64url").toString("utf-8"));
        if (!decoded.i || !decoded.e) return null;
        if (decoded.c && Math.floor(Date.now() / 1000) - decoded.c > HA2_SESSION_TTL_SECONDS) return null;
        return {
            token: decoded.t || "",
            userId: decoded.i,
            email: decoded.e
        };
    } catch  {
        return null;
    }
}
async function resolveHa2UserFromRequest(request) {
    const rawToken = request.cookies.get(HA2_SESSION_COOKIE)?.value;
    if (!rawToken) return null;
    const selfPayload = unpackSelfContainedToken(rawToken);
    const innerToken = selfPayload?.token || rawToken;
    const redis = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$redis$2e$ts__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["getRedisClient"])().catch(()=>null);
    let raw = null;
    if (redis && redis.isOpen) {
        raw = await redis.get(`${HA2_SESSION_PREFIX}${innerToken}`).catch(()=>null);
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
        const session = JSON.parse(raw);
        let user = null;
        if (session.email === HA2_DEMO_USER_EMAIL && session.userId === HA2_DEMO_USER.id) {
            user = {
                ...HA2_DEMO_USER
            };
        } else if (session.email === HA2_DEMO_USER_EMAIL || session.userId === HA2_DEMO_USER.id) {
            user = {
                ...HA2_DEMO_USER
            };
        } else {
            user = await findHa2UserById(session.userId);
        }
        if (!user) {
            if (redis && redis.isOpen) await redis.del(`${HA2_SESSION_PREFIX}${innerToken}`).catch(()=>null);
            const store = getMemorySessions();
            store.delete(innerToken);
            return null;
        }
        if (redis && redis.isOpen && selfPayload) {
            await redis.set(`${HA2_SESSION_PREFIX}${innerToken}`, JSON.stringify(selfPayload), {
                EX: HA2_SESSION_TTL_SECONDS
            }).catch(()=>null);
        }
        if (redis && redis.isOpen) {
            await redis.expire(`${HA2_SESSION_PREFIX}${innerToken}`, HA2_SESSION_TTL_SECONDS).catch(()=>null);
        }
        return user;
    } catch  {
        if (redis && redis.isOpen) await redis.del(`${HA2_SESSION_PREFIX}${innerToken}`).catch(()=>null);
        const store = getMemorySessions();
        store.delete(innerToken);
        return null;
    }
}
async function destroyHa2Session(request) {
    const rawToken = request.cookies.get(HA2_SESSION_COOKIE)?.value;
    if (!rawToken) return;
    const selfPayload = unpackSelfContainedToken(rawToken);
    const innerToken = selfPayload?.token || rawToken;
    const redis = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$redis$2e$ts__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["getRedisClient"])().catch(()=>null);
    if (redis && redis.isOpen) {
        await redis.del(`${HA2_SESSION_PREFIX}${innerToken}`).catch(()=>null);
    }
    const store = getMemorySessions();
    store.delete(innerToken);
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
}),
"[project]/src/middleware.ts [middleware-edge] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "config",
    ()=>config,
    "middleware",
    ()=>middleware
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$esm$2f$api$2f$server$2e$js__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/esm/api/server.js [middleware-edge] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$esm$2f$server$2f$web$2f$exports$2f$index$2e$js__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/esm/server/web/exports/index.js [middleware-edge] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$ha2$2d$auth$2e$ts__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/ha2-auth.ts [middleware-edge] (ecmascript)");
;
;
const AUTH_ROUTES = [
    "/login",
    "/register"
];
function middleware(request) {
    const { pathname } = request.nextUrl;
    const hasSession = Boolean(request.cookies.get(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$ha2$2d$auth$2e$ts__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["HA2_SESSION_COOKIE"])?.value);
    // Unauthenticated users hitting app root should land on login immediately.
    // Avoids the dark client-only spinner that looks like a black screen.
    if (!hasSession && (pathname === "/" || pathname === "")) {
        const url = request.nextUrl.clone();
        url.pathname = "/login";
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$esm$2f$server$2f$web$2f$exports$2f$index$2e$js__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["NextResponse"].redirect(url);
    }
    // Authenticated users shouldn't stay on auth screens.
    if (hasSession && AUTH_ROUTES.some((route)=>pathname === route || pathname.startsWith(`${route}/`))) {
        const url = request.nextUrl.clone();
        url.pathname = "/";
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$esm$2f$server$2f$web$2f$exports$2f$index$2e$js__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["NextResponse"].redirect(url);
    }
    return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$esm$2f$server$2f$web$2f$exports$2f$index$2e$js__$5b$middleware$2d$edge$5d$__$28$ecmascript$29$__["NextResponse"].next();
}
const config = {
    matcher: [
        "/((?!api|_next/static|_next/image|favicon.ico|public).*)"
    ]
};
}),
]);

//# sourceMappingURL=%5Broot-of-the-server%5D__35aeda8e._.js.map