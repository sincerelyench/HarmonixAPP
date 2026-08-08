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
"[project]/src/app/api/match/candidates/route.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "GET",
    ()=>GET
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/server.js [app-route] (ecmascript)");
;
// Mock candidate data with UUID IDs
const MOCK_CANDIDATES = [
    {
        id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
        nickname: "林清",
        age: 29,
        gender: "female",
        avatar: null,
        bio: "喜欢阅读和旅行，希望找到一个能一起探索世界的人",
        profile: {
            appearance: "温柔知性，长发，喜欢穿简约风格的衣服",
            income: "互联网产品经理，年薪 30w+",
            personality: "温和、细心、有耐心，偶尔有点小固执",
            values: "重视家庭，但也希望保持个人空间和独立性",
            interests: [
                "阅读",
                "旅行",
                "瑜伽",
                "摄影"
            ]
        }
    },
    {
        id: "b2c3d4e5-f6a7-8901-bcde-f12345678901",
        nickname: "苏然",
        age: 31,
        gender: "female",
        avatar: null,
        bio: "设计师，热爱艺术和生活美学",
        profile: {
            appearance: "气质优雅，短发，喜欢艺术感的穿搭",
            income: "自由设计师，收入稳定",
            personality: "创意丰富、感性、有同理心",
            values: "追求精神共鸣，物质要求不高",
            interests: [
                "艺术展",
                "咖啡",
                "写作",
                "电影"
            ]
        }
    },
    {
        id: "c3d4e5f6-a7b8-9012-cdef-123456789012",
        nickname: "陈悦",
        age: 27,
        gender: "female",
        avatar: null,
        bio: "医生，工作忙碌但渴望真诚的陪伴",
        profile: {
            appearance: "清爽干练，笑容温暖",
            income: "三甲医院医生，收入稳定",
            personality: "理性、负责、有担当",
            values: "家庭观念强，希望找理解医疗工作的人",
            interests: [
                "健身",
                "烹饪",
                "旅行"
            ]
        }
    }
];
async function GET() {
    // In a real app, this would query from database based on user preferences
    return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
        candidates: MOCK_CANDIDATES
    });
}
}),
];

//# sourceMappingURL=%5Broot-of-the-server%5D__dd3da0ae._.js.map