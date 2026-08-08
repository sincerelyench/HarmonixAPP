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
"[externals]/crypto [external] (crypto, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("crypto", () => require("crypto"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/after-task-async-storage.external.js [external] (next/dist/server/app-render/after-task-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/after-task-async-storage.external.js", () => require("next/dist/server/app-render/after-task-async-storage.external.js"));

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
"[project]/src/lib/ha2-ai-config.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "getBackendApiBase",
    ()=>getBackendApiBase,
    "getDoubaoSdkConfig",
    ()=>getDoubaoSdkConfig,
    "getDoubaoSpeechAsrConfig",
    ()=>getDoubaoSpeechAsrConfig
]);
var __TURBOPACK__imported__module__$5b$externals$5d2f$fs__$5b$external$5d$__$28$fs$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/fs [external] (fs, cjs)");
var __TURBOPACK__imported__module__$5b$externals$5d2f$path__$5b$external$5d$__$28$path$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/path [external] (path, cjs)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$dotenv$40$17$2e$2$2e$3$2f$node_modules$2f$dotenv$2f$lib$2f$main$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/dotenv@17.2.3/node_modules/dotenv/lib/main.js [app-route] (ecmascript)");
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
function getDoubaoSdkConfig() {
    loadProjectEnv();
    const apiKey = process.env.DOUBAO_API_KEY;
    const modelBaseUrl = process.env.DOUBAO_BASE_URL;
    if (!apiKey || !modelBaseUrl) {
        throw new Error("DOUBAO_API_KEY 或 DOUBAO_BASE_URL 未配置");
    }
    return {
        apiKey,
        baseUrl: modelBaseUrl,
        modelBaseUrl
    };
}
function getDoubaoSpeechAsrConfig() {
    loadProjectEnv();
    const apiKey = process.env.DOUBAO_SPEECH_API_KEY;
    const resourceId = process.env.DOUBAO_SPEECH_RESOURCE_ID;
    const recognizeUrl = process.env.DOUBAO_SPEECH_RECOGNIZE_URL || "https://openspeech.bytedance.com/api/v3/auc/bigmodel/recognize/flash";
    const timeoutSeconds = Number(process.env.DOUBAO_SPEECH_TIMEOUT_SECONDS || "25");
    if (!apiKey || !resourceId) {
        throw new Error("DOUBAO_SPEECH_API_KEY 或 DOUBAO_SPEECH_RESOURCE_ID 未配置");
    }
    return {
        apiKey,
        resourceId,
        recognizeUrl,
        timeoutMs: Number.isFinite(timeoutSeconds) ? Math.max(timeoutSeconds, 1) * 1000 : 25000
    };
}
function getBackendApiBase() {
    loadProjectEnv();
    const origin = (process.env.HA2_BACKEND_ORIGIN || "http://127.0.0.1:8000").replace(/\/+$/, "");
    const prefix = (process.env.API_PREFIX || "/ha/api/v1").replace(/\/+$/, "");
    return `${origin}${prefix}`;
}
}),
"[project]/src/app/api/asr/route.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "POST",
    ()=>POST,
    "dynamic",
    ()=>dynamic,
    "runtime",
    ()=>runtime
]);
var __TURBOPACK__imported__module__$5b$externals$5d2f$crypto__$5b$external$5d$__$28$crypto$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/crypto [external] (crypto, cjs)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/server.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$ha2$2d$ai$2d$config$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/ha2-ai-config.ts [app-route] (ecmascript)");
;
;
;
const dynamic = "force-dynamic";
const runtime = "nodejs";
function normalizeAudioFormat(format) {
    if (format === "mp3" || format === "m4a" || format === "wav" || format === "ogg_opus") {
        return format;
    }
    if (format === "webm") {
        return "ogg_opus";
    }
    return undefined;
}
function extractText(payload) {
    if (!payload || typeof payload !== "object") return "";
    const direct = payload.text;
    if (typeof direct === "string") return direct.trim();
    const result = payload.result;
    if (result && typeof result === "object") {
        const resultText = result.text;
        if (typeof resultText === "string") return resultText.trim();
        const utterances = result.utterances;
        if (Array.isArray(utterances)) {
            const merged = utterances.map((item)=>item && typeof item === "object" && typeof item.text === "string" ? item.text : "").join("").trim();
            if (merged) return merged;
        }
    }
    const data = payload.data;
    if (data && typeof data === "object" && typeof data.text === "string") {
        return data.text.trim();
    }
    return "";
}
async function POST(request) {
    try {
        const body = await request.json();
        if (!body.base64Data && !body.url) {
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                error: "base64Data 或 url 必填一项"
            }, {
                status: 400
            });
        }
        if (!body.base64Data) {
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                error: "当前仅支持 base64 音频上传"
            }, {
                status: 400
            });
        }
        const { apiKey, resourceId, recognizeUrl, timeoutMs } = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$ha2$2d$ai$2d$config$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getDoubaoSpeechAsrConfig"])();
        const base64 = body.base64Data.includes(",") ? body.base64Data.split(",").pop() ?? body.base64Data : body.base64Data;
        const audioFormat = normalizeAudioFormat(body.format);
        const controller = new AbortController();
        const timeoutId = setTimeout(()=>controller.abort(), timeoutMs);
        const response = await fetch(recognizeUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Api-Key": apiKey,
                "X-Api-Resource-Id": resourceId,
                "X-Api-Request-Id": (0, __TURBOPACK__imported__module__$5b$externals$5d2f$crypto__$5b$external$5d$__$28$crypto$2c$__cjs$29$__["randomUUID"])().replace(/-/g, ""),
                "X-Api-Sequence": "1"
            },
            body: JSON.stringify({
                user: {
                    uid: "ha2-web"
                },
                audio: {
                    data: base64,
                    ...audioFormat ? {
                        format: audioFormat
                    } : {}
                },
                request: {
                    model_name: "bigmodel",
                    enable_itn: true
                }
            }),
            signal: controller.signal
        });
        clearTimeout(timeoutId);
        const result = await response.json().catch(()=>({}));
        const apiStatusCode = response.headers.get("x-api-status-code");
        const apiMessage = response.headers.get("x-api-message");
        if (!response.ok) {
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                error: typeof result.message === "string" && result.message || typeof result.error === "string" && result.error || "语音识别失败，请重试或改用文字输入"
            }, {
                status: 503
            });
        }
        if (apiStatusCode && apiStatusCode !== "20000000") {
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                error: apiMessage || "语音识别失败，请重试或改用文字输入"
            }, {
                status: 503
            });
        }
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            text: extractText(result),
            duration: typeof result.result?.duration === "number" ? result.result.duration : null
        });
    } catch (err) {
        const msg = err instanceof Error && err.name === "AbortError" ? "语音识别超时，请重试或改用文字输入" : err instanceof Error ? err.message : "未知错误";
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            error: msg
        }, {
            status: 500
        });
    }
}
}),
];

//# sourceMappingURL=%5Broot-of-the-server%5D__838de704._.js.map