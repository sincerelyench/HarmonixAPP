(globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push([typeof document === "object" ? document.currentScript : undefined,
"[project]/src/lib/supabase-config-inject.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "SUPABASE_CONFIG_READY_EVENT",
    ()=>SUPABASE_CONFIG_READY_EVENT,
    "SupabaseConfigProvider",
    ()=>SupabaseConfigProvider,
    "useSupabaseConfig",
    ()=>useSupabaseConfig
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/compiled/react/jsx-dev-runtime.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
;
var _s = __turbopack_context__.k.signature(), _s1 = __turbopack_context__.k.signature();
"use client";
;
const SupabaseConfigContext = /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["createContext"])({
    config: null,
    isLoading: true,
    error: null
});
const SUPABASE_CONFIG_READY_EVENT = "supabase-config-ready";
function useSupabaseConfig() {
    _s();
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useContext"])(SupabaseConfigContext);
}
_s(useSupabaseConfig, "gDsCjeeItUuvgOWf1v4qoK9RF6k=");
function SupabaseConfigProvider({ children }) {
    _s1();
    const [config, setConfig] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(null);
    const [isLoading, setIsLoading] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(true);
    const [error, setError] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(null);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "SupabaseConfigProvider.useEffect": ()=>{
            fetch("/api/supabase-config").then({
                "SupabaseConfigProvider.useEffect": (res)=>{
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    return res.json();
                }
            }["SupabaseConfigProvider.useEffect"]).then({
                "SupabaseConfigProvider.useEffect": (data)=>{
                    if (data.url && data.anonKey) {
                        setConfig(data);
                        window.__SUPABASE_CONFIG__ = data;
                        window.dispatchEvent(new CustomEvent(SUPABASE_CONFIG_READY_EVENT, {
                            detail: data
                        }));
                    } else {
                        throw new Error("Invalid config response");
                    }
                }
            }["SupabaseConfigProvider.useEffect"]).catch({
                "SupabaseConfigProvider.useEffect": (err)=>{
                    setError(err.message);
                    console.error("Failed to load Supabase config:", err);
                }
            }["SupabaseConfigProvider.useEffect"]).finally({
                "SupabaseConfigProvider.useEffect": ()=>{
                    setIsLoading(false);
                }
            }["SupabaseConfigProvider.useEffect"]);
        }
    }["SupabaseConfigProvider.useEffect"], []);
    // 配置加载完成前不渲染子组件，避免 AuthProvider 提前初始化
    if (isLoading) {
        return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
            "data-inspector-line": "64",
            "data-inspector-column": "6",
            "data-inspector-relative-path": "src/lib/supabase-config-inject.tsx",
            className: "flex min-h-screen items-center justify-center bg-[#0E0B1A]",
            children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                "data-inspector-line": "65",
                "data-inspector-column": "8",
                "data-inspector-relative-path": "src/lib/supabase-config-inject.tsx",
                className: "h-6 w-6 animate-spin rounded-full border-2 border-[#F5C9A8] border-t-transparent"
            }, void 0, false, {
                fileName: "[project]/src/lib/supabase-config-inject.tsx",
                lineNumber: 58,
                columnNumber: 9
            }, this)
        }, void 0, false, {
            fileName: "[project]/src/lib/supabase-config-inject.tsx",
            lineNumber: 57,
            columnNumber: 12
        }, this);
    }
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(SupabaseConfigContext.Provider, {
        "data-inspector-line": "71",
        "data-inspector-column": "4",
        "data-inspector-relative-path": "src/lib/supabase-config-inject.tsx",
        value: {
            config,
            isLoading,
            error
        },
        children: children
    }, void 0, false, {
        fileName: "[project]/src/lib/supabase-config-inject.tsx",
        lineNumber: 61,
        columnNumber: 10
    }, this);
}
_s1(SupabaseConfigProvider, "NmT+97hJVSxLtUcM68Z0lcbwmWM=");
_c = SupabaseConfigProvider;
var _c;
__turbopack_context__.k.register(_c, "SupabaseConfigProvider");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/lib/base-path.ts [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "BASE_PATH",
    ()=>BASE_PATH,
    "apiPath",
    ()=>apiPath,
    "withBasePath",
    ()=>withBasePath
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$build$2f$polyfills$2f$process$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = /*#__PURE__*/ __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/build/polyfills/process.js [app-client] (ecmascript)");
const rawBasePath = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$build$2f$polyfills$2f$process$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"].env.NEXT_PUBLIC_BASE_PATH?.trim() ?? "";
const BASE_PATH = rawBasePath && rawBasePath !== "/" ? rawBasePath.replace(/\/+$/, "") : "";
function withBasePath(path) {
    if (!path) return BASE_PATH || "/";
    if (!BASE_PATH) return path;
    if (path === "/") return `${BASE_PATH}/`;
    return `${BASE_PATH}${path.startsWith("/") ? path : `/${path}`}`;
}
function apiPath(path) {
    return withBasePath(path.startsWith("/api/") || path === "/api" ? path : `/api${path.startsWith("/") ? path : `/${path}`}`);
}
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/lib/auth-context.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "AuthProvider",
    ()=>AuthProvider,
    "useAuth",
    ()=>useAuth
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/compiled/react/jsx-dev-runtime.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$base$2d$path$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/base-path.ts [app-client] (ecmascript)");
;
var _s = __turbopack_context__.k.signature(), _s1 = __turbopack_context__.k.signature();
"use client";
;
;
const AuthContext = /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["createContext"])({
    user: null,
    session: null,
    isLoading: true,
    isAuthenticated: false,
    signOut: async ()=>{},
    refreshSession: async ()=>{}
});
function useAuth() {
    _s();
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useContext"])(AuthContext);
}
_s(useAuth, "gDsCjeeItUuvgOWf1v4qoK9RF6k=");
function AuthProvider({ children }) {
    _s1();
    const [user, setUser] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(null);
    const [session, setSession] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(null);
    const [isLoading, setIsLoading] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(true);
    const refreshSession = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useCallback"])({
        "AuthProvider.useCallback[refreshSession]": async ()=>{
            try {
                const res = await fetch((0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$base$2d$path$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["apiPath"])("/api/auth/session"), {
                    credentials: "include",
                    cache: "no-store"
                });
                const data = await res.json();
                setSession(data.session ?? null);
                setUser(data.session?.user ?? null);
            } catch  {
                setSession(null);
                setUser(null);
            }
        }
    }["AuthProvider.useCallback[refreshSession]"], []);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "AuthProvider.useEffect": ()=>{
            let mounted = true;
            async function init() {
                try {
                    const res = await fetch((0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$base$2d$path$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["apiPath"])("/api/auth/session"), {
                        credentials: "include",
                        cache: "no-store"
                    });
                    const data = await res.json();
                    if (mounted) {
                        setSession(data.session ?? null);
                        setUser(data.session?.user ?? null);
                        setIsLoading(false);
                    }
                } catch  {
                    if (mounted) {
                        setSession(null);
                        setUser(null);
                        setIsLoading(false);
                    }
                }
            }
            init();
            return ({
                "AuthProvider.useEffect": ()=>{
                    mounted = false;
                }
            })["AuthProvider.useEffect"];
        }
    }["AuthProvider.useEffect"], []);
    const signOut = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useCallback"])({
        "AuthProvider.useCallback[signOut]": async ()=>{
            try {
                await fetch((0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$base$2d$path$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["apiPath"])("/api/auth/logout"), {
                    method: "POST",
                    credentials: "include"
                });
                setSession(null);
                setUser(null);
            } catch (error) {
                console.error("Sign out error:", error);
            }
        }
    }["AuthProvider.useCallback[signOut]"], []);
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(AuthContext.Provider, {
        "data-inspector-line": "110",
        "data-inspector-column": "4",
        "data-inspector-relative-path": "src/lib/auth-context.tsx",
        value: {
            user,
            session,
            isLoading,
            isAuthenticated: !!user,
            signOut,
            refreshSession
        },
        children: children
    }, void 0, false, {
        fileName: "[project]/src/lib/auth-context.tsx",
        lineNumber: 101,
        columnNumber: 10
    }, this);
}
_s1(AuthProvider, "CTPubrFLhlb396V6JVzZar9TGvE=");
_c = AuthProvider;
var _c;
__turbopack_context__.k.register(_c, "AuthProvider");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/src/components/providers.tsx [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "Providers",
    ()=>Providers
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/compiled/react/jsx-dev-runtime.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$supabase$2d$config$2d$inject$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/supabase-config-inject.tsx [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$auth$2d$context$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/auth-context.tsx [app-client] (ecmascript)");
"use client";
;
;
;
function Providers({ children }) {
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$supabase$2d$config$2d$inject$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__["SupabaseConfigProvider"], {
        "data-inspector-line": "9",
        "data-inspector-column": "4",
        "data-inspector-relative-path": "src/components/providers.tsx",
        children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$auth$2d$context$2e$tsx__$5b$app$2d$client$5d$__$28$ecmascript$29$__["AuthProvider"], {
            "data-inspector-line": "10",
            "data-inspector-column": "6",
            "data-inspector-relative-path": "src/components/providers.tsx",
            children: children
        }, void 0, false, {
            fileName: "[project]/src/components/providers.tsx",
            lineNumber: 12,
            columnNumber: 7
        }, this)
    }, void 0, false, {
        fileName: "[project]/src/components/providers.tsx",
        lineNumber: 11,
        columnNumber: 10
    }, this);
}
_c = Providers;
var _c;
__turbopack_context__.k.register(_c, "Providers");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
"[project]/node_modules/.pnpm/hotkeys-js@3.13.15/node_modules/hotkeys-js/dist/hotkeys.esm.js [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>hotkeys
]);
/**! 
 * hotkeys-js v3.13.15 
 * A simple micro-library for defining and dispatching keyboard shortcuts. It has no dependencies. 
 * 
 * Copyright (c) 2025 kenny wong <wowohoo@qq.com> 
 * https://github.com/jaywcjlove/hotkeys-js.git 
 * 
 * @website: https://jaywcjlove.github.io/hotkeys-js
 
 * Licensed under the MIT license 
 */ const isff = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase().indexOf('firefox') > 0 : false;
/** Bind event */ function addEvent(object, event, method, useCapture) {
    if (object.addEventListener) {
        object.addEventListener(event, method, useCapture);
    } else if (object.attachEvent) {
        object.attachEvent("on".concat(event), method);
    }
}
function removeEvent(object, event, method, useCapture) {
    if (object.removeEventListener) {
        object.removeEventListener(event, method, useCapture);
    } else if (object.detachEvent) {
        object.detachEvent("on".concat(event), method);
    }
}
/** Convert modifier keys to their corresponding key codes */ function getMods(modifier, key) {
    const mods = key.slice(0, key.length - 1);
    for(let i = 0; i < mods.length; i++)mods[i] = modifier[mods[i].toLowerCase()];
    return mods;
}
/** Process the input key string and convert it to an array */ function getKeys(key) {
    if (typeof key !== 'string') key = '';
    key = key.replace(/\s/g, ''); // Match any whitespace character, including spaces, tabs, form feeds, etc.
    const keys = key.split(','); // Allow multiple shortcuts separated by ','
    let index = keys.lastIndexOf('');
    // Shortcut may include ',' — special handling needed
    for(; index >= 0;){
        keys[index - 1] += ',';
        keys.splice(index, 1);
        index = keys.lastIndexOf('');
    }
    return keys;
}
/** Compare arrays of modifier keys */ function compareArray(a1, a2) {
    const arr1 = a1.length >= a2.length ? a1 : a2;
    const arr2 = a1.length >= a2.length ? a2 : a1;
    let isIndex = true;
    for(let i = 0; i < arr1.length; i++){
        if (arr2.indexOf(arr1[i]) === -1) isIndex = false;
    }
    return isIndex;
}
// Special Keys
const _keyMap = {
    backspace: 8,
    '⌫': 8,
    tab: 9,
    clear: 12,
    enter: 13,
    '↩': 13,
    return: 13,
    esc: 27,
    escape: 27,
    space: 32,
    left: 37,
    up: 38,
    right: 39,
    down: 40,
    /// https://w3c.github.io/uievents/#events-keyboard-key-location
    arrowup: 38,
    arrowdown: 40,
    arrowleft: 37,
    arrowright: 39,
    del: 46,
    delete: 46,
    ins: 45,
    insert: 45,
    home: 36,
    end: 35,
    pageup: 33,
    pagedown: 34,
    capslock: 20,
    num_0: 96,
    num_1: 97,
    num_2: 98,
    num_3: 99,
    num_4: 100,
    num_5: 101,
    num_6: 102,
    num_7: 103,
    num_8: 104,
    num_9: 105,
    num_multiply: 106,
    num_add: 107,
    num_enter: 108,
    num_subtract: 109,
    num_decimal: 110,
    num_divide: 111,
    '⇪': 20,
    ',': 188,
    '.': 190,
    '/': 191,
    '`': 192,
    '-': isff ? 173 : 189,
    '=': isff ? 61 : 187,
    ';': isff ? 59 : 186,
    '\'': 222,
    '{': 219,
    '}': 221,
    '[': 219,
    ']': 221,
    '\\': 220
};
// Modifier Keys
const _modifier = {
    // shiftKey
    '⇧': 16,
    shift: 16,
    // altKey
    '⌥': 18,
    alt: 18,
    option: 18,
    // ctrlKey
    '⌃': 17,
    ctrl: 17,
    control: 17,
    // metaKey
    '⌘': 91,
    cmd: 91,
    meta: 91,
    command: 91
};
const modifierMap = {
    16: 'shiftKey',
    18: 'altKey',
    17: 'ctrlKey',
    91: 'metaKey',
    shiftKey: 16,
    ctrlKey: 17,
    altKey: 18,
    metaKey: 91
};
const _mods = {
    16: false,
    18: false,
    17: false,
    91: false
};
const _handlers = {};
// F1~F12 special key
for(let k = 1; k < 20; k++){
    _keyMap["f".concat(k)] = 111 + k;
}
/** Record the pressed keys */ let _downKeys = [];
/** Whether the window has already listened to the focus event */ let winListendFocus = null;
/** Default hotkey scope */ let _scope = 'all';
/** Map to record elements with bound events */ const elementEventMap = new Map();
/** Return key code */ const code = (x)=>_keyMap[x.toLowerCase()] || _modifier[x.toLowerCase()] || x.toUpperCase().charCodeAt(0);
const getKey = (x)=>Object.keys(_keyMap).find((k)=>_keyMap[k] === x);
const getModifier = (x)=>Object.keys(_modifier).find((k)=>_modifier[k] === x);
/** Set or get the current scope (defaults to 'all') */ function setScope(scope) {
    _scope = scope || 'all';
}
/** Get the current scope */ function getScope() {
    return _scope || 'all';
}
/** Get the key codes of the currently pressed keys */ function getPressedKeyCodes() {
    return _downKeys.slice(0);
}
function getPressedKeyString() {
    return _downKeys.map((c)=>getKey(c) || getModifier(c) || String.fromCharCode(c));
}
function getAllKeyCodes() {
    const result = [];
    Object.keys(_handlers).forEach((k)=>{
        _handlers[k].forEach((_ref)=>{
            let { key, scope, mods, shortcut } = _ref;
            result.push({
                scope,
                shortcut,
                mods,
                keys: key.split('+').map((v)=>code(v))
            });
        });
    });
    return result;
}
/** hotkey is effective only when filter return true */ function filter(event) {
    const target = event.target || event.srcElement;
    const { tagName } = target;
    let flag = true;
    const isInput = tagName === 'INPUT' && ![
        'checkbox',
        'radio',
        'range',
        'button',
        'file',
        'reset',
        'submit',
        'color'
    ].includes(target.type);
    // ignore: isContentEditable === 'true', <input> and <textarea> when readOnly state is false, <select>
    if (target.isContentEditable || (isInput || tagName === 'TEXTAREA' || tagName === 'SELECT') && !target.readOnly) {
        flag = false;
    }
    return flag;
}
/** Determine whether the pressed key matches a specific key, returns true or false */ function isPressed(keyCode) {
    if (typeof keyCode === 'string') {
        keyCode = code(keyCode); // Convert to key code
    }
    return _downKeys.indexOf(keyCode) !== -1;
}
/** Loop through and delete all handlers with the specified scope */ function deleteScope(scope, newScope) {
    let handlers;
    let i;
    // If no scope is specified, get the current scope
    if (!scope) scope = getScope();
    for(const key in _handlers){
        if (Object.prototype.hasOwnProperty.call(_handlers, key)) {
            handlers = _handlers[key];
            for(i = 0; i < handlers.length;){
                if (handlers[i].scope === scope) {
                    const deleteItems = handlers.splice(i, 1);
                    deleteItems.forEach((_ref2)=>{
                        let { element } = _ref2;
                        return removeKeyEvent(element);
                    });
                } else {
                    i++;
                }
            }
        }
    }
    // If the current scope has been deleted, reset the scope to 'all'
    if (getScope() === scope) setScope(newScope || 'all');
}
/** Clear modifier keys */ function clearModifier(event) {
    let key = event.keyCode || event.which || event.charCode;
    if (event.key && event.key.toLowerCase() === 'capslock') {
        // Ensure that when capturing keystrokes in modern browsers,
        // uppercase and lowercase letters (such as R and r) return the same key value.
        // https://github.com/jaywcjlove/hotkeys-js/pull/514
        // https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/key
        key = code(event.key);
    }
    const i = _downKeys.indexOf(key);
    // Remove the pressed key from the list
    if (i >= 0) {
        _downKeys.splice(i, 1);
    }
    // Special handling for the command key: fix the issue where keyup only triggers once for command combos
    if (event.key && event.key.toLowerCase() === 'meta') {
        _downKeys.splice(0, _downKeys.length);
    }
    // Clear modifier keys: shiftKey, altKey, ctrlKey, (command || metaKey)
    if (key === 93 || key === 224) key = 91;
    if (key in _mods) {
        _mods[key] = false;
        // Reset the modifier key status to false
        for(const k in _modifier)if (_modifier[k] === key) hotkeys[k] = false;
    }
}
function unbind(keysInfo) {
    // unbind(), unbind all keys
    if (typeof keysInfo === 'undefined') {
        Object.keys(_handlers).forEach((key)=>{
            Array.isArray(_handlers[key]) && _handlers[key].forEach((info)=>eachUnbind(info));
            delete _handlers[key];
        });
        removeKeyEvent(null);
    } else if (Array.isArray(keysInfo)) {
        // support like : unbind([{key: 'ctrl+a', scope: 's1'}, {key: 'ctrl-a', scope: 's2', splitKey: '-'}])
        keysInfo.forEach((info)=>{
            if (info.key) eachUnbind(info);
        });
    } else if (typeof keysInfo === 'object') {
        // support like unbind({key: 'ctrl+a, ctrl+b', scope:'abc'})
        if (keysInfo.key) eachUnbind(keysInfo);
    } else if (typeof keysInfo === 'string') {
        for(var _len = arguments.length, args = new Array(_len > 1 ? _len - 1 : 0), _key = 1; _key < _len; _key++){
            args[_key - 1] = arguments[_key];
        }
        // support old method
        // eslint-disable-line
        let [scope, method] = args;
        if (typeof scope === 'function') {
            method = scope;
            scope = '';
        }
        eachUnbind({
            key: keysInfo,
            scope,
            method,
            splitKey: '+'
        });
    }
}
/** Unbind hotkeys for a specific scope */ const eachUnbind = (_ref3)=>{
    let { key, scope, method, splitKey = '+' } = _ref3;
    const multipleKeys = getKeys(key);
    multipleKeys.forEach((originKey)=>{
        const unbindKeys = originKey.split(splitKey);
        const len = unbindKeys.length;
        const lastKey = unbindKeys[len - 1];
        const keyCode = lastKey === '*' ? '*' : code(lastKey);
        if (!_handlers[keyCode]) return;
        // If scope is not provided, get the current scope
        if (!scope) scope = getScope();
        const mods = len > 1 ? getMods(_modifier, unbindKeys) : [];
        const unbindElements = [];
        _handlers[keyCode] = _handlers[keyCode].filter((record)=>{
            // Check if the method matches; if method is provided, must be equal to unbind
            const isMatchingMethod = method ? record.method === method : true;
            const isUnbind = isMatchingMethod && record.scope === scope && compareArray(record.mods, mods);
            if (isUnbind) unbindElements.push(record.element);
            return !isUnbind;
        });
        unbindElements.forEach((element)=>removeKeyEvent(element));
    });
};
/** Handle the callback function for the corresponding hotkey */ function eventHandler(event, handler, scope, element) {
    if (handler.element !== element) {
        return;
    }
    let modifiersMatch;
    // Check if it is within the current scope
    if (handler.scope === scope || handler.scope === 'all') {
        // Check whether modifier keys match (returns true if they do)
        modifiersMatch = handler.mods.length > 0;
        for(const y in _mods){
            if (Object.prototype.hasOwnProperty.call(_mods, y)) {
                if (!_mods[y] && handler.mods.indexOf(+y) > -1 || _mods[y] && handler.mods.indexOf(+y) === -1) {
                    modifiersMatch = false;
                }
            }
        }
        // Call the handler function; ignore if it's only a modifier key
        if (handler.mods.length === 0 && !_mods[16] && !_mods[18] && !_mods[17] && !_mods[91] || modifiersMatch || handler.shortcut === '*') {
            handler.keys = [];
            handler.keys = handler.keys.concat(_downKeys);
            if (handler.method(event, handler) === false) {
                if (event.preventDefault) event.preventDefault();
                else event.returnValue = false;
                if (event.stopPropagation) event.stopPropagation();
                if (event.cancelBubble) event.cancelBubble = true;
            }
        }
    }
}
/** Handle the keydown event */ function dispatch(event, element) {
    const asterisk = _handlers['*'];
    let key = event.keyCode || event.which || event.charCode;
    // Ensure that when capturing keystrokes in modern browsers,
    // uppercase and lowercase letters (such as R and r) return the same key value.
    // https://github.com/jaywcjlove/hotkeys-js/pull/514
    // https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/key
    // CapsLock key
    // There's an issue where `keydown` and `keyup` events are not triggered after CapsLock is enabled to activate uppercase.
    if (event.key && event.key.toLowerCase() === 'capslock') {
        return;
    }
    // Form control filter: by default, shortcut keys are not triggered in form elements
    if (!hotkeys.filter.call(this, event)) return;
    // In Gecko (Firefox), the command key code is 224; unify it with WebKit (Chrome)
    // In WebKit, left and right command keys have different codes
    if (key === 93 || key === 224) key = 91;
    /**
   * Collect bound keys
   * If an Input Method Editor is processing key input and the event is keydown, return 229.
   * https://stackoverflow.com/questions/25043934/is-it-ok-to-ignore-keydown-events-with-keycode-229
   * http://lists.w3.org/Archives/Public/www-dom/2010JulSep/att-0182/keyCode-spec.html
   */ if (_downKeys.indexOf(key) === -1 && key !== 229) _downKeys.push(key);
    /**
   * Jest test cases are required.
   * ===============================
   */ [
        'metaKey',
        'ctrlKey',
        'altKey',
        'shiftKey'
    ].forEach((keyName)=>{
        const keyNum = modifierMap[keyName];
        if (event[keyName] && _downKeys.indexOf(keyNum) === -1) {
            _downKeys.push(keyNum);
        } else if (!event[keyName] && _downKeys.indexOf(keyNum) > -1) {
            _downKeys.splice(_downKeys.indexOf(keyNum), 1);
        } else if (keyName === 'metaKey' && event[keyName]) {
            // If the command key is pressed, clear all non-modifier keys except the current event key.
            // This is because keyup for non-modifier keys will NEVER be triggered when command is pressed.
            // This is a known browser limitation.
            _downKeys = _downKeys.filter((k)=>k in modifierMap || k === key);
        }
    });
    /**
   * -------------------------------
   */ if (key in _mods) {
        _mods[key] = true;
        // Register special modifier keys to the `hotkeys` object
        for(const k in _modifier){
            if (Object.prototype.hasOwnProperty.call(_modifier, k)) {
                const eventKey = modifierMap[_modifier[k]];
                hotkeys[k] = event[eventKey];
            }
        }
        if (!asterisk) return;
    }
    // Bind the modifier keys in modifierMap to the event
    for(const e in _mods){
        if (Object.prototype.hasOwnProperty.call(_mods, e)) {
            _mods[e] = event[modifierMap[e]];
        }
    }
    /**
   * https://github.com/jaywcjlove/hotkeys/pull/129
   * This solves the issue in Firefox on Windows where hotkeys corresponding to special characters would not trigger.
   * An example of this is ctrl+alt+m on a Swedish keyboard which is used to type μ.
   * Browser support: https://caniuse.com/#feat=keyboardevent-getmodifierstate
   */ if (event.getModifierState && !(event.altKey && !event.ctrlKey) && event.getModifierState('AltGraph')) {
        if (_downKeys.indexOf(17) === -1) {
            _downKeys.push(17);
        }
        if (_downKeys.indexOf(18) === -1) {
            _downKeys.push(18);
        }
        _mods[17] = true;
        _mods[18] = true;
    }
    // Get the current scope (defaults to 'all')
    const scope = getScope();
    // Handle any hotkeys registered as '*'
    if (asterisk) {
        for(let i = 0; i < asterisk.length; i++){
            if (asterisk[i].scope === scope && (event.type === 'keydown' && asterisk[i].keydown || event.type === 'keyup' && asterisk[i].keyup)) {
                eventHandler(event, asterisk[i], scope, element);
            }
        }
    }
    // If the key is not registered, return
    if (!(key in _handlers)) return;
    const handlerKey = _handlers[key];
    const keyLen = handlerKey.length;
    for(let i = 0; i < keyLen; i++){
        if (event.type === 'keydown' && handlerKey[i].keydown || event.type === 'keyup' && handlerKey[i].keyup) {
            if (handlerKey[i].key) {
                const record = handlerKey[i];
                const { splitKey } = record;
                const keyShortcut = record.key.split(splitKey);
                const _downKeysCurrent = []; // Store the current key codes
                for(let a = 0; a < keyShortcut.length; a++){
                    _downKeysCurrent.push(code(keyShortcut[a]));
                }
                if (_downKeysCurrent.sort().join('') === _downKeys.sort().join('')) {
                    // Match found, call the handler
                    eventHandler(event, record, scope, element);
                }
            }
        }
    }
}
function hotkeys(key, option, method) {
    _downKeys = [];
    /** List of hotkeys to handle */ const keys = getKeys(key);
    let mods = [];
    /** Default scope is 'all', meaning effective in all scopes */ let scope = 'all';
    /** Element to which the hotkey events are bound */ let element = document;
    let i = 0;
    let keyup = false;
    let keydown = true;
    let splitKey = '+';
    let capture = false;
    /** Allow only a single callback */ let single = false;
    // Determine if the second argument is a function (no options provided)
    if (method === undefined && typeof option === 'function') {
        method = option;
    }
    // Parse options object
    if (Object.prototype.toString.call(option) === '[object Object]') {
        if (option.scope) scope = option.scope; // Set scope
        if (option.element) element = option.element; // Set binding element
        if (option.keyup) keyup = option.keyup;
        if (option.keydown !== undefined) keydown = option.keydown;
        if (option.capture !== undefined) capture = option.capture;
        if (typeof option.splitKey === 'string') splitKey = option.splitKey;
        if (option.single === true) single = true;
    }
    if (typeof option === 'string') scope = option;
    // If only one callback is allowed, unbind the existing one first
    if (single) unbind(key, scope);
    // Handle each hotkey
    for(; i < keys.length; i++){
        key = keys[i].split(splitKey); // Split into individual keys
        mods = [];
        // If it's a combination, extract modifier keys
        if (key.length > 1) mods = getMods(_modifier, key);
        // Convert non-modifier key to key code
        key = key[key.length - 1];
        key = key === '*' ? '*' : code(key); // '*' means match all hotkeys
        // Initialize handler array if this key has no handlers yet
        if (!(key in _handlers)) _handlers[key] = [];
        _handlers[key].push({
            keyup,
            keydown,
            scope,
            mods,
            shortcut: keys[i],
            method,
            key: keys[i],
            splitKey,
            element
        });
    }
    // Register hotkey event listeners on the global document
    if (typeof element !== 'undefined' && window) {
        if (!elementEventMap.has(element)) {
            const keydownListener = function() {
                let event = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : window.event;
                return dispatch(event, element);
            };
            const keyupListenr = function() {
                let event = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : window.event;
                dispatch(event, element);
                clearModifier(event);
            };
            elementEventMap.set(element, {
                keydownListener,
                keyupListenr,
                capture
            });
            addEvent(element, 'keydown', keydownListener, capture);
            addEvent(element, 'keyup', keyupListenr, capture);
        }
        // Register focus event listener once to clear pressed keys on window focus
        if (!winListendFocus) {
            const listener = ()=>{
                _downKeys = [];
            };
            winListendFocus = {
                listener,
                capture
            };
            addEvent(window, 'focus', listener, capture);
        }
    }
}
function trigger(shortcut) {
    let scope = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 'all';
    Object.keys(_handlers).forEach((key)=>{
        const dataList = _handlers[key].filter((item)=>item.scope === scope && item.shortcut === shortcut);
        dataList.forEach((data)=>{
            if (data && data.method) {
                data.method();
            }
        });
    });
}
/** Clean up event listeners. After unbinding, check whether the element still has any hotkeys bound. If not, remove its event listeners. */ function removeKeyEvent(element) {
    const values = Object.values(_handlers).flat();
    const findindex = values.findIndex((_ref4)=>{
        let { element: el } = _ref4;
        return el === element;
    });
    if (findindex < 0) {
        const { keydownListener, keyupListenr, capture } = elementEventMap.get(element) || {};
        if (keydownListener && keyupListenr) {
            removeEvent(element, 'keyup', keyupListenr, capture);
            removeEvent(element, 'keydown', keydownListener, capture);
            elementEventMap.delete(element);
        }
    }
    if (values.length <= 0 || elementEventMap.size <= 0) {
        // Remove all event listeners from all elements
        const eventKeys = Object.keys(elementEventMap);
        eventKeys.forEach((el)=>{
            const { keydownListener, keyupListenr, capture } = elementEventMap.get(el) || {};
            if (keydownListener && keyupListenr) {
                removeEvent(el, 'keyup', keyupListenr, capture);
                removeEvent(el, 'keydown', keydownListener, capture);
                elementEventMap.delete(el);
            }
        });
        // Clear the elementEventMap
        elementEventMap.clear();
        // Clear all handlers
        Object.keys(_handlers).forEach((key)=>delete _handlers[key]);
        // Remove the global window focus event listener
        if (winListendFocus) {
            const { listener, capture } = winListendFocus;
            removeEvent(window, 'focus', listener, capture);
            winListendFocus = null;
        }
    }
}
const _api = {
    getPressedKeyString,
    setScope,
    getScope,
    deleteScope,
    getPressedKeyCodes,
    getAllKeyCodes,
    isPressed,
    filter,
    trigger,
    unbind,
    keyMap: _keyMap,
    modifier: _modifier,
    modifierMap
};
for(const a in _api){
    if (Object.prototype.hasOwnProperty.call(_api, a)) {
        hotkeys[a] = _api[a];
    }
}
if (typeof window !== 'undefined') {
    const _hotkeys = window.hotkeys;
    hotkeys.noConflict = (deep)=>{
        if (deep && window.hotkeys === hotkeys) {
            window.hotkeys = _hotkeys;
        }
        return hotkeys;
    };
    window.hotkeys = hotkeys;
}
;
}),
"[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/utils/highlight.js [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "setupHighlighter",
    ()=>setupHighlighter
]);
/**
 * mirror from https://github.com/facebook/react/blob/v16.13.1/packages/react-devtools-shared/src/backend/views/Highlighter/index.js
 */ // This plug-in provides in-page highlighting of the selected element.
// It is used by the browser extension nad the standalone DevTools shell
// (when connected to a browser).
// It is not currently the mechanism used to highlight React Native views.
// That is done by the React Native Inspector component.
let iframesListeningTo = new Set();
function setupHighlighter(handlers) {
    function startInspectingNative() {
        registerListenersOnWindow(window);
    }
    function registerListenersOnWindow(window1) {
        // This plug-in may run in non-DOM environments (e.g. React Native).
        if (window1 && typeof window1.addEventListener === 'function') {
            window1.addEventListener('click', onClick, true);
            window1.addEventListener('mousedown', onMouseEvent, true);
            window1.addEventListener('mouseover', onMouseEvent, true);
            window1.addEventListener('mouseup', onMouseEvent, true);
            window1.addEventListener('pointerdown', onPointerDown, true);
            window1.addEventListener('pointerover', onPointerOver, true);
            window1.addEventListener('pointerup', onPointerUp, true);
        }
    }
    function stopInspectingNative() {
        removeListenersOnWindow(window);
        iframesListeningTo.forEach((frame)=>{
            try {
                removeListenersOnWindow(frame.contentWindow);
            } catch (error) {
            // This can error when the iframe is on a cross-origin.
            }
        });
        iframesListeningTo = new Set();
    }
    function removeListenersOnWindow(window1) {
        // This plug-in may run in non-DOM environments (e.g. React Native).
        if (window1 && typeof window1.removeEventListener === 'function') {
            window1.removeEventListener('click', onClick, true);
            window1.removeEventListener('mousedown', onMouseEvent, true);
            window1.removeEventListener('mouseover', onMouseEvent, true);
            window1.removeEventListener('mouseup', onMouseEvent, true);
            window1.removeEventListener('pointerdown', onPointerDown, true);
            window1.removeEventListener('pointerover', onPointerOver, true);
            window1.removeEventListener('pointerup', onPointerUp, true);
        }
    }
    function onClick(event) {
        var _a;
        event.preventDefault();
        event.stopPropagation();
        stopInspectingNative();
        (_a = handlers.onClick) === null || _a === void 0 ? void 0 : _a.call(handlers, event.target);
    }
    function onMouseEvent(event) {
        event.preventDefault();
        event.stopPropagation();
    }
    function onPointerDown(event) {
        event.preventDefault();
        event.stopPropagation();
    }
    function onPointerOver(event) {
        var _a;
        event.preventDefault();
        event.stopPropagation();
        const target = event.target;
        if (target.tagName === 'IFRAME') {
            const iframe = target;
            try {
                if (!iframesListeningTo.has(iframe)) {
                    const window1 = iframe.contentWindow;
                    registerListenersOnWindow(window1);
                    iframesListeningTo.add(iframe);
                }
            } catch (error) {
            // This can error when the iframe is on a cross-origin.
            }
        }
        (_a = handlers.onPointerOver) === null || _a === void 0 ? void 0 : _a.call(handlers, event.target);
    }
    function onPointerUp(event) {
        event.preventDefault();
        event.stopPropagation();
    }
    startInspectingNative();
    return stopInspectingNative;
}
}),
"[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/utils/fiber.js [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

/**
 * only native html tag fiber's type will be string,
 * all the others (component / functional component / context) type will be function or object
 */ __turbopack_context__.s([
    "getDirectParentFiber",
    ()=>getDirectParentFiber,
    "getElementFiber",
    ()=>getElementFiber,
    "getElementFiberUpward",
    ()=>getElementFiberUpward,
    "getFiberName",
    ()=>getFiberName,
    "isForwardRef",
    ()=>isForwardRef,
    "isNativeTagFiber",
    ()=>isNativeTagFiber,
    "isReactSymbolFiber",
    ()=>isReactSymbolFiber
]);
const isNativeTagFiber = (fiber)=>typeof (fiber === null || fiber === void 0 ? void 0 : fiber.type) === 'string';
const isReactSymbolFiber = (fiber)=>{
    var _a;
    return typeof ((_a = fiber === null || fiber === void 0 ? void 0 : fiber.type) === null || _a === void 0 ? void 0 : _a.$$typeof) === 'symbol';
};
const isForwardRef = (fiber)=>{
    var _a;
    return ((_a = fiber === null || fiber === void 0 ? void 0 : fiber.type) === null || _a === void 0 ? void 0 : _a.$$typeof) === Symbol.for('react.forward_ref');
};
const getElementFiber = (element)=>{
    const fiberKey = Object.keys(element).find((key)=>/**
     * for react <= v16.13.1
     * https://github.com/facebook/react/blob/v16.13.1/packages/react-dom/src/client/ReactDOMComponentTree.js#L21
     */ key.startsWith('__reactInternalInstance$') || key.startsWith('__reactFiber$'));
    if (fiberKey) {
        return element[fiberKey];
    }
    return undefined;
};
const getElementFiberUpward = (element)=>{
    if (!element) return undefined;
    const fiber = getElementFiber(element);
    if (fiber) return fiber;
    return getElementFiberUpward(element.parentElement);
};
const getDirectParentFiber = (child)=>{
    let current = child.return;
    while(current){
        /**
         * react fiber symbol types see:
         * https://github.com/facebook/react/blob/v17.0.0/packages/shared/ReactSymbols.js#L39-L58
         */ if (!isReactSymbolFiber(current)) {
            return current;
        }
        current = current.return;
    }
    return null;
};
const getFiberName = (fiber)=>{
    const fiberType = fiber === null || fiber === void 0 ? void 0 : fiber.type;
    if (!fiberType) return undefined;
    const { displayName, name } = fiberType;
    if (typeof displayName === 'string') {
        return displayName;
    } else if (typeof name === 'string') {
        return name;
    }
    return undefined;
};
}),
"[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/utils/inspect.js [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "getCodeInfoFromDebugSource",
    ()=>getCodeInfoFromDebugSource,
    "getCodeInfoFromFiber",
    ()=>getCodeInfoFromFiber,
    "getCodeInfoFromProps",
    ()=>getCodeInfoFromProps,
    "getElementCodeInfo",
    ()=>getElementCodeInfo,
    "getElementInspect",
    ()=>getElementInspect,
    "getNamedFiber",
    ()=>getNamedFiber,
    "getReferenceFiber",
    ()=>getReferenceFiber
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$fiber$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/utils/fiber.js [app-client] (ecmascript)");
;
const getCodeInfoFromDebugSource = (fiber)=>{
    var _a, _b;
    if (!fiber) return undefined;
    const debugSource = (_a = fiber._debugSource) !== null && _a !== void 0 ? _a : (_b = fiber._debugOwner) === null || _b === void 0 ? void 0 : _b._debugSource;
    if (!debugSource) return undefined;
    const { fileName, lineNumber, columnNumber } = debugSource;
    if (fileName && lineNumber) {
        return {
            lineNumber: String(lineNumber),
            columnNumber: String(columnNumber !== null && columnNumber !== void 0 ? columnNumber : 1),
            /**
             * `fileName` in `_debugSource` is absolutely
             * ---
             *
             * compatible with the incorrect `fileName: "</xxx/file>"` by [rspack](https://github.com/web-infra-dev/rspack)
             */ absolutePath: fileName.match(/^<.*>$/) ? fileName.replace(/^<|>$/g, '') : fileName
        };
    }
    return undefined;
};
const getCodeInfoFromProps = (fiber)=>{
    if (!(fiber === null || fiber === void 0 ? void 0 : fiber.pendingProps)) return undefined;
    const { 'data-inspector-line': lineNumber, 'data-inspector-column': columnNumber, 'data-inspector-relative-path': relativePath } = fiber.pendingProps;
    if (lineNumber && columnNumber && relativePath) {
        return {
            lineNumber,
            columnNumber,
            relativePath
        };
    }
    return undefined;
};
const getCodeInfoFromFiber = (fiber)=>{
    const codeInfos = [
        getCodeInfoFromDebugSource(fiber),
        getCodeInfoFromProps(fiber)
    ].filter(Boolean);
    if (!codeInfos.length) return undefined;
    return Object.assign({}, ...codeInfos);
};
const getReferenceFiber = (baseFiber)=>{
    if (!baseFiber) return undefined;
    const directParent = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$fiber$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["getDirectParentFiber"])(baseFiber);
    if (!directParent) return undefined;
    const isParentNative = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$fiber$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isNativeTagFiber"])(directParent);
    const isOnlyOneChild = !directParent.child.sibling;
    let referenceFiber = !isParentNative && isOnlyOneChild ? directParent : baseFiber;
    // fallback for cannot find code-info fiber when traverse to root
    const originReferenceFiber = referenceFiber;
    while(referenceFiber){
        if (getCodeInfoFromFiber(referenceFiber)) return referenceFiber;
        referenceFiber = referenceFiber.return;
    }
    return originReferenceFiber;
};
const getElementCodeInfo = (element)=>{
    const fiber = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$fiber$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["getElementFiberUpward"])(element);
    const referenceFiber = getReferenceFiber(fiber);
    return getCodeInfoFromFiber(referenceFiber);
};
const getNamedFiber = (baseFiber)=>{
    var _a, _b;
    let fiber = baseFiber;
    // fallback for cannot find code-info fiber when traverse to root
    let originNamedFiber;
    while(fiber){
        let parent = (_a = fiber.return) !== null && _a !== void 0 ? _a : undefined;
        let forwardParent;
        while((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$fiber$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isReactSymbolFiber"])(parent)){
            if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$fiber$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["isForwardRef"])(parent)) {
                forwardParent = parent;
            }
            parent = (_b = parent === null || parent === void 0 ? void 0 : parent.return) !== null && _b !== void 0 ? _b : undefined;
        }
        if (forwardParent) {
            fiber = forwardParent;
        }
        if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$fiber$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["getFiberName"])(fiber)) {
            if (!originNamedFiber) originNamedFiber = fiber;
            if (getCodeInfoFromFiber(fiber)) return fiber;
        }
        fiber = parent;
    }
    return originNamedFiber;
};
const getElementInspect = (element)=>{
    const fiber = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$fiber$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["getElementFiberUpward"])(element);
    const referenceFiber = getReferenceFiber(fiber);
    const namedFiber = getNamedFiber(referenceFiber);
    const fiberName = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$fiber$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["getFiberName"])(namedFiber);
    const nodeName = element.nodeName.toLowerCase();
    const title = fiberName ? `${nodeName} in <${fiberName}>` : nodeName;
    return {
        fiber: referenceFiber,
        name: fiberName,
        title
    };
};
}),
"[project]/node_modules/.pnpm/react-dev-utils@12.0.1_eslint@9.39.2_jiti@2.6.1__typescript@5.9.3_webpack@5.104.1_esbuild@0.25.12_postcss@8.5.6_/node_modules/react-dev-utils/launchEditorEndpoint.js [app-client] (ecmascript)", ((__turbopack_context__, module, exports) => {
"use strict";

/**
 * Copyright (c) 2015-present, Facebook, Inc.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */ // TODO: we might want to make this injectable to support DEV-time non-root URLs.
module.exports = '/__open-stack-frame-in-editor';
}),
"[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/utils/editor.js [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "gotoServerEditor",
    ()=>gotoServerEditor,
    "gotoVSCode",
    ()=>gotoVSCode,
    "gotoVSCodeInsiders",
    ()=>gotoVSCodeInsiders,
    "gotoWebStorm",
    ()=>gotoWebStorm
]);
/**
 * https://github.com/facebook/create-react-app/blob/v5.0.1/packages/react-dev-utils/launchEditorEndpoint.js
 * used in https://github.com/facebook/create-react-app/blob/v5.0.1/packages/react-dev-utils/errorOverlayMiddleware.js#L14
 */ // @ts-expect-error import from deep path for reduce load files
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$utils$40$12$2e$0$2e$1_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$typescript$40$5$2e$9$2e$3_webpack$40$5$2e$104$2e$1_esbuild$40$0$2e$25$2e$12_postcss$40$8$2e$5$2e$6_$2f$node_modules$2f$react$2d$dev$2d$utils$2f$launchEditorEndpoint$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/react-dev-utils@12.0.1_eslint@9.39.2_jiti@2.6.1__typescript@5.9.3_webpack@5.104.1_esbuild@0.25.12_postcss@8.5.6_/node_modules/react-dev-utils/launchEditorEndpoint.js [app-client] (ecmascript)");
;
const getCodeInfo = (_codeInfo)=>'codeInfo' in _codeInfo ? _codeInfo.codeInfo : _codeInfo;
const gotoServerEditor = (_codeInfo)=>{
    if (!_codeInfo) return;
    const codeInfo = getCodeInfo(_codeInfo);
    const { lineNumber, columnNumber, relativePath, absolutePath } = codeInfo;
    const isRelative = Boolean(relativePath);
    const fileName = isRelative ? relativePath : absolutePath;
    if (!fileName) {
        console.error(`[react-dev-inspector] Cannot open editor without source fileName`, codeInfo);
        return;
    }
    const launchParams = {
        fileName,
        lineNumber,
        colNumber: columnNumber
    };
    /**
     * api path in '@react-dev-inspector/middlewares' launchEditorMiddleware
     */ const apiRoute = isRelative ? `${__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$utils$40$12$2e$0$2e$1_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$typescript$40$5$2e$9$2e$3_webpack$40$5$2e$104$2e$1_esbuild$40$0$2e$25$2e$12_postcss$40$8$2e$5$2e$6_$2f$node_modules$2f$react$2d$dev$2d$utils$2f$launchEditorEndpoint$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"]}/relative` : __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$utils$40$12$2e$0$2e$1_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$typescript$40$5$2e$9$2e$3_webpack$40$5$2e$104$2e$1_esbuild$40$0$2e$25$2e$12_postcss$40$8$2e$5$2e$6_$2f$node_modules$2f$react$2d$dev$2d$utils$2f$launchEditorEndpoint$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"];
    fetch(`${apiRoute}?${new URLSearchParams(launchParams)}`);
};
const gotoVSCode = (_codeInfo, options)=>{
    const codeInfo = getCodeInfo(_codeInfo);
    if (!codeInfo.absolutePath) {
        console.error(`[react-dev-inspector] Cannot open editor without source fileName`, codeInfo);
        return;
    }
    const { absolutePath, lineNumber, columnNumber } = codeInfo;
    const schema = (options === null || options === void 0 ? void 0 : options.insiders) ? 'vscode-insiders' : 'vscode';
    window.open(`${schema}://file/${absolutePath}:${lineNumber}:${columnNumber}`);
};
const gotoVSCodeInsiders = (codeInfo)=>{
    return gotoVSCode(codeInfo, {
        insiders: true
    });
};
const gotoWebStorm = (_codeInfo)=>{
    const codeInfo = getCodeInfo(_codeInfo);
    if (!codeInfo.absolutePath) {
        console.error(`[react-dev-inspector] Cannot open editor without source fileName`, codeInfo);
        return;
    }
    const { absolutePath, lineNumber, columnNumber } = codeInfo;
    window.open(`webstorm://open?file=${absolutePath}&line=${lineNumber}&column=${columnNumber}`);
};
}),
"[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/hooks/use-layout-effect.js [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "useLayoutEffect",
    ()=>useLayoutEffect
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
var _a;
;
const useLayoutEffect = typeof window !== 'undefined' && ((_a = window === null || window === void 0 ? void 0 : window.document) === null || _a === void 0 ? void 0 : _a.createElement) ? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useLayoutEffect"] : __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"];
}),
"[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/hooks/use-effect-event.js [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "useEffectEvent",
    ()=>useEffectEvent
]);
/**
 * Simple but not robust implement of React18 experimental hook `useEffectEvent`,
 *   to keep compatible with other React versions.
 *
 * for some more robust implements, you can see:
 * - `useEvent` in https://github.com/scottrippey/react-use-event-hook
 * - `useMemoizedFn` in https://github.com/alibaba/hooks
 */ var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
;
const useEffectEvent = (callback)=>{
    const callbackRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])(callback);
    /**
     * same as modify ref value in `useEffect`, use for avoid tear of layout update
     */ callbackRef.current = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useMemo"])({
        "useEffectEvent.useMemo": ()=>callback
    }["useEffectEvent.useMemo"], [
        callback
    ]);
    const stableRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])();
    // init once
    if (!stableRef.current) {
        stableRef.current = function(...args) {
            var _a;
            return (_a = callbackRef.current) === null || _a === void 0 ? void 0 : _a.apply(this, args);
        };
    }
    return stableRef.current;
};
}),
"[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/hooks/use-mouse.js [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "useMousePosition",
    ()=>useMousePosition
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
;
const useMousePosition = ({ disable })=>{
    const mouseRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])({
        x: 0,
        y: 0
    });
    const recordMousePoint = (ev)=>{
        mouseRef.current.x = ev.clientX;
        mouseRef.current.y = ev.clientY;
    };
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "useMousePosition.useEffect": ()=>{
            if (!disable) {
                document.addEventListener('mousemove', recordMousePoint, true);
            }
            return ({
                "useMousePosition.useEffect": ()=>{
                    document.removeEventListener('mousemove', recordMousePoint, true);
                }
            })["useMousePosition.useEffect"];
        }
    }["useMousePosition.useEffect"], [
        disable
    ]);
    return mouseRef;
};
}),
"[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/utils/overlay.js [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

/**
 * mirror from https://github.com/facebook/react/blob/v16.13.1/packages/react-devtools-shared/src/backend/views/Highlighter/Overlay.js
 *
 * remove all process for iframe, because iframe only need to think in chrome extension app,
 * which will deal multiple levels of nesting iframe.
 */ __turbopack_context__.s([
    "getElementDimensions",
    ()=>getElementDimensions,
    "getNestedBoundingClientRect",
    ()=>getNestedBoundingClientRect
]);
function getNestedBoundingClientRect(node) {
    return node.getBoundingClientRect();
}
function getElementDimensions(domElement) {
    const calculatedStyle = window.getComputedStyle(domElement);
    return {
        borderLeft: Number.parseInt(calculatedStyle.borderLeftWidth, 10),
        borderRight: Number.parseInt(calculatedStyle.borderRightWidth, 10),
        borderTop: Number.parseInt(calculatedStyle.borderTopWidth, 10),
        borderBottom: Number.parseInt(calculatedStyle.borderBottomWidth, 10),
        marginLeft: Number.parseInt(calculatedStyle.marginLeft, 10),
        marginRight: Number.parseInt(calculatedStyle.marginRight, 10),
        marginTop: Number.parseInt(calculatedStyle.marginTop, 10),
        marginBottom: Number.parseInt(calculatedStyle.marginBottom, 10),
        paddingLeft: Number.parseInt(calculatedStyle.paddingLeft, 10),
        paddingRight: Number.parseInt(calculatedStyle.paddingRight, 10),
        paddingTop: Number.parseInt(calculatedStyle.paddingTop, 10),
        paddingBottom: Number.parseInt(calculatedStyle.paddingBottom, 10)
    };
}
}),
"[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/Overlay.js [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "Overlay",
    ()=>Overlay
]);
/**
 * mirror from https://github.com/facebook/react/blob/v16.13.1/packages/react-devtools-shared/src/backend/views/utils.js
 */ var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$overlay$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/utils/overlay.js [app-client] (ecmascript)");
;
// Note that the Overlay components are not affected by the active Theme,
// because they highlight elements in the main Chrome window (outside of devtools).
// The colors below were chosen to roughly match those used by Chrome devtools.
class OverlayRect {
    constructor(doc, container){
        Object.defineProperty(this, "node", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "border", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "padding", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "content", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        this.node = doc.createElement('div');
        this.border = doc.createElement('div');
        this.padding = doc.createElement('div');
        this.content = doc.createElement('div');
        this.border.style.borderColor = overlayStyles.border;
        this.padding.style.borderColor = overlayStyles.padding;
        this.content.style.backgroundColor = overlayStyles.background;
        Object.assign(this.node.style, {
            borderColor: overlayStyles.margin,
            pointerEvents: 'none',
            position: 'fixed'
        });
        this.node.style.zIndex = '10000000';
        this.node.appendChild(this.border);
        this.border.appendChild(this.padding);
        this.padding.appendChild(this.content);
        // ensure OverlayRect dom always before OverlayTip dom rather than cover OverlayTip
        container.prepend(this.node);
    }
    remove() {
        if (this.node.parentNode) {
            this.node.parentNode.removeChild(this.node);
        }
    }
    update(box, dims) {
        boxWrap(dims, 'margin', this.node);
        boxWrap(dims, 'border', this.border);
        boxWrap(dims, 'padding', this.padding);
        Object.assign(this.content.style, {
            height: `${box.height - dims.borderTop - dims.borderBottom - dims.paddingTop - dims.paddingBottom}px`,
            width: `${box.width - dims.borderLeft - dims.borderRight - dims.paddingLeft - dims.paddingRight}px`
        });
        Object.assign(this.node.style, {
            top: `${box.top - dims.marginTop}px`,
            left: `${box.left - dims.marginLeft}px`
        });
    }
}
class OverlayTip {
    constructor(doc, container){
        Object.defineProperty(this, "tip", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "nameSpan", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "titleDiv", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "infoDiv", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "dimSpan", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        this.tip = doc.createElement('div');
        Object.assign(this.tip.style, {
            display: 'flex',
            flexFlow: 'row nowrap',
            alignItems: 'center',
            backgroundColor: '#333740',
            borderRadius: '2px',
            fontFamily: '"SFMono-Regular", Consolas, "Liberation Mono", Menlo, Courier, monospace',
            fontWeight: 'bold',
            padding: '6px 8px',
            pointerEvents: 'none',
            position: 'fixed',
            fontSize: '12px',
            whiteSpace: 'nowrap'
        });
        this.nameSpan = doc.createElement('span');
        this.tip.appendChild(this.nameSpan);
        Object.assign(this.nameSpan.style, {
            display: 'flex',
            flexDirection: 'column',
            borderRight: '1px solid #aaaaaa',
            paddingRight: '0.8rem',
            marginRight: '0.8rem'
        });
        this.titleDiv = doc.createElement('div');
        this.nameSpan.appendChild(this.titleDiv);
        Object.assign(this.titleDiv.style, {
            color: '#ee78e6',
            fontSize: '16px'
        });
        this.infoDiv = doc.createElement('div');
        this.nameSpan.appendChild(this.infoDiv);
        Object.assign(this.infoDiv.style, {
            color: '#ee78e6',
            fontSize: '14px'
        });
        this.dimSpan = doc.createElement('span');
        this.tip.appendChild(this.dimSpan);
        Object.assign(this.dimSpan.style, {
            color: '#d7d7d7'
        });
        this.tip.style.zIndex = '10000000';
        container.appendChild(this.tip);
    }
    remove() {
        if (this.tip.parentNode) {
            this.tip.parentNode.removeChild(this.tip);
        }
    }
    updateText(name, info, width, height) {
        this.titleDiv.textContent = name;
        this.infoDiv.textContent = info !== null && info !== void 0 ? info : '';
        this.dimSpan.textContent = `${Math.round(width)}px × ${Math.round(height)}px`;
    }
    updatePosition(dims, bounds) {
        const tipRect = this.tip.getBoundingClientRect();
        const tipPos = findTipPos(dims, bounds, {
            width: tipRect.width,
            height: tipRect.height
        });
        Object.assign(this.tip.style, tipPos.style);
    }
}
class Overlay {
    constructor(){
        Object.defineProperty(this, "window", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "tipBoundsWindow", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "container", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "tip", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "rects", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "removeCallback", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        // Find the root window, because overlays are positioned relative to it.
        const currentWindow = window.__REACT_DEVTOOLS_TARGET_WINDOW__ || window;
        this.window = currentWindow;
        // When opened in shells/dev,
        // the tooltip should be bound by the app iframe, not by the topmost window.
        const tipBoundsWindow = window.__REACT_DEVTOOLS_TARGET_WINDOW__ || window;
        this.tipBoundsWindow = tipBoundsWindow;
        const doc = currentWindow.document;
        this.container = doc.createElement('div');
        this.container.style.zIndex = '10000000';
        this.tip = new OverlayTip(doc, this.container);
        this.rects = [];
        this.removeCallback = ()=>{};
        doc.body.appendChild(this.container);
    }
    remove() {
        this.tip.remove();
        this.rects.forEach((rect)=>{
            rect.remove();
        });
        this.rects.length = 0;
        if (this.container.parentNode) {
            this.container.parentNode.removeChild(this.container);
        }
        this.removeCallback();
    }
    setRemoveCallback(callback) {
        this.removeCallback = callback.bind(this);
    }
    inspect(nodes, name, info) {
        var _a;
        // We can't get the size of text nodes or comment nodes. React as of v15
        // heavily uses comment nodes to delimit text.
        const elements = nodes.filter((node)=>node.nodeType === Node.ELEMENT_NODE);
        while(this.rects.length > elements.length){
            const rect = this.rects.pop();
            rect === null || rect === void 0 ? void 0 : rect.remove();
        }
        if (elements.length === 0) {
            return;
        }
        while(this.rects.length < elements.length){
            this.rects.push(new OverlayRect(this.window.document, this.container));
        }
        const outerBox = {
            top: Number.POSITIVE_INFINITY,
            right: Number.NEGATIVE_INFINITY,
            bottom: Number.NEGATIVE_INFINITY,
            left: Number.POSITIVE_INFINITY
        };
        elements.forEach((element, index)=>{
            const box = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$overlay$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["getNestedBoundingClientRect"])(element, this.window);
            const dims = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$overlay$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["getElementDimensions"])(element);
            outerBox.top = Math.min(outerBox.top, box.top - dims.marginTop);
            outerBox.right = Math.max(outerBox.right, box.left + box.width + dims.marginRight);
            outerBox.bottom = Math.max(outerBox.bottom, box.top + box.height + dims.marginBottom);
            outerBox.left = Math.min(outerBox.left, box.left - dims.marginLeft);
            const rect = this.rects[index];
            rect.update(box, dims);
        });
        if (!name) {
            name = elements[0].nodeName.toLowerCase();
            const node = elements[0];
            const hook = (_a = node.ownerDocument.defaultView) === null || _a === void 0 ? void 0 : _a.__REACT_DEVTOOLS_GLOBAL_HOOK__;
            if (hook === null || hook === void 0 ? void 0 : hook.rendererInterfaces) {
                let ownerName = null;
                for (const rendererInterface of hook.rendererInterfaces.values()){
                    const id = rendererInterface.getFiberIDForNative(node, true);
                    if (id !== null) {
                        ownerName = rendererInterface.getDisplayNameForFiberID(id, true);
                        break;
                    }
                }
                if (ownerName) {
                    name += ` (in ${ownerName})`;
                }
            }
        }
        this.tip.updateText(name, info, outerBox.right - outerBox.left, outerBox.bottom - outerBox.top);
        const tipBounds = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$overlay$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["getNestedBoundingClientRect"])(this.tipBoundsWindow.document.documentElement, this.window);
        this.tip.updatePosition({
            top: outerBox.top,
            left: outerBox.left,
            height: outerBox.bottom - outerBox.top,
            width: outerBox.right - outerBox.left
        }, {
            top: tipBounds.top + this.tipBoundsWindow.scrollY,
            left: tipBounds.left + this.tipBoundsWindow.scrollX,
            height: this.tipBoundsWindow.innerHeight,
            width: this.tipBoundsWindow.innerWidth
        });
    }
}
function findTipPos(dims, bounds, tipSize) {
    const tipHeight = Math.max(tipSize.height, 20);
    const tipWidth = Math.max(tipSize.width, 60);
    const margin = 5;
    let top;
    if (dims.top + dims.height + tipHeight <= bounds.top + bounds.height) {
        if (dims.top + dims.height < bounds.top + 0) {
            top = bounds.top + margin;
        } else {
            top = dims.top + dims.height + margin;
        }
    } else if (dims.top - tipHeight <= bounds.top + bounds.height) {
        if (dims.top - tipHeight - margin < bounds.top + margin) {
            top = bounds.top + margin;
        } else {
            top = dims.top - tipHeight - margin;
        }
    } else {
        top = bounds.top + bounds.height - tipHeight - margin;
    }
    let left = dims.left + margin;
    if (dims.left < bounds.left) {
        left = bounds.left + margin;
    }
    if (dims.left + tipWidth > bounds.left + bounds.width) {
        left = bounds.left + bounds.width - tipWidth - margin;
    }
    return {
        style: {
            top: `${top}px`,
            left: `${left}px`
        }
    };
}
function boxWrap(dims, what, node) {
    Object.assign(node.style, {
        borderTopWidth: `${dims[`${what}Top`]}px`,
        borderLeftWidth: `${dims[`${what}Left`]}px`,
        borderRightWidth: `${dims[`${what}Right`]}px`,
        borderBottomWidth: `${dims[`${what}Bottom`]}px`,
        borderStyle: 'solid'
    });
}
const overlayStyles = {
    background: 'rgba(120, 170, 210, 0.7)',
    padding: 'rgba(77, 200, 0, 0.3)',
    margin: 'rgba(255, 155, 0, 0.3)',
    border: 'rgba(255, 200, 50, 0.3)'
};
}),
"[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/Inspector.js [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "Inspector",
    ()=>Inspector,
    "defaultHotkeys",
    ()=>defaultHotkeys
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$build$2f$polyfills$2f$process$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = /*#__PURE__*/ __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/build/polyfills/process.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/compiled/react/jsx-runtime.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$hotkeys$2d$js$40$3$2e$13$2e$15$2f$node_modules$2f$hotkeys$2d$js$2f$dist$2f$hotkeys$2e$esm$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/hotkeys-js@3.13.15/node_modules/hotkeys-js/dist/hotkeys.esm.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$highlight$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/utils/highlight.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$inspect$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/utils/inspect.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$editor$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/utils/editor.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$hooks$2f$use$2d$layout$2d$effect$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/hooks/use-layout-effect.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$hooks$2f$use$2d$effect$2d$event$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/hooks/use-effect-event.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$hooks$2f$use$2d$mouse$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/hooks/use-mouse.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$Overlay$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/react-dev-inspector@2.0.1_@types+react@19.2.10_eslint@9.39.2_jiti@2.6.1__react@19.2.3_typescr_gxvol7vbhklbcbuce4btw67rva/node_modules/react-dev-inspector/es/Inspector/Overlay.js [app-client] (ecmascript)");
'use client';
;
;
;
;
;
;
const defaultHotkeys = ()=>{
    var _a;
    return ((_a = navigator.platform) === null || _a === void 0 ? void 0 : _a.startsWith('Mac')) ? [
        'Ctrl',
        'Shift',
        'Command',
        'C'
    ] : [
        'Ctrl',
        'Shift',
        'Alt',
        'C'
    ];
};
const Inspector = (props)=>{
    const { keys, onHoverElement, onClickElement, onInspectElement, active: controlledActive, onActiveChange, disableLaunchEditor, disable = ("TURBOPACK compile-time value", "development") !== 'development', children } = props;
    const [isActive, setActive] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(controlledActive !== null && controlledActive !== void 0 ? controlledActive : false);
    // sync state as controlled component
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$hooks$2f$use$2d$layout$2d$effect$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useLayoutEffect"])({
        "Inspector.useLayoutEffect": ()=>{
            if (controlledActive !== undefined) {
                setActive(controlledActive);
            }
        }
    }["Inspector.useLayoutEffect"], [
        controlledActive
    ]);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "Inspector.useEffect": ()=>{
            isActive ? startInspect() : stopInspect();
            return stopInspect;
        }
    }["Inspector.useEffect"], [
        isActive
    ]);
    // hotkeys-js params need string
    const hotkey = keys === null ? null : (keys !== null && keys !== void 0 ? keys : []).join('+');
    /** inspector tooltip overlay */ const overlayRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useRef"])();
    const mouseRef = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$hooks$2f$use$2d$mouse$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useMousePosition"])({
        disable
    });
    const activate = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$hooks$2f$use$2d$effect$2d$event$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffectEvent"])({
        "Inspector.useEffectEvent[activate]": ()=>{
            onActiveChange === null || onActiveChange === void 0 ? void 0 : onActiveChange(true);
            if (controlledActive === undefined) {
                setActive(true);
            }
        }
    }["Inspector.useEffectEvent[activate]"]);
    const deactivate = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$hooks$2f$use$2d$effect$2d$event$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffectEvent"])({
        "Inspector.useEffectEvent[deactivate]": ()=>{
            onActiveChange === null || onActiveChange === void 0 ? void 0 : onActiveChange(false);
            if (controlledActive === undefined) {
                setActive(false);
            }
        }
    }["Inspector.useEffectEvent[deactivate]"]);
    const startInspect = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$hooks$2f$use$2d$effect$2d$event$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffectEvent"])({
        "Inspector.useEffectEvent[startInspect]": ()=>{
            if (overlayRef.current || disable) return;
            const overlay = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$Overlay$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["Overlay"]();
            overlayRef.current = overlay;
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$hotkeys$2d$js$40$3$2e$13$2e$15$2f$node_modules$2f$hotkeys$2d$js$2f$dist$2f$hotkeys$2e$esm$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"])(`esc`, deactivate);
            const stopCallback = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$highlight$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["setupHighlighter"])({
                onPointerOver: handleHoverElement,
                onClick: handleClickElement
            });
            overlay.setRemoveCallback(stopCallback);
            // inspect element immediately at mouse point
            const initPoint = mouseRef.current;
            const initElement = document.elementFromPoint(initPoint.x, initPoint.y);
            if (initElement) handleHoverElement(initElement);
        }
    }["Inspector.useEffectEvent[startInspect]"]);
    const stopInspect = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$hooks$2f$use$2d$effect$2d$event$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffectEvent"])({
        "Inspector.useEffectEvent[stopInspect]": ()=>{
            var _a;
            (_a = overlayRef.current) === null || _a === void 0 ? void 0 : _a.remove();
            overlayRef.current = undefined;
            __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$hotkeys$2d$js$40$3$2e$13$2e$15$2f$node_modules$2f$hotkeys$2d$js$2f$dist$2f$hotkeys$2e$esm$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"].unbind(`esc`, deactivate);
        }
    }["Inspector.useEffectEvent[stopInspect]"]);
    const handleHoverElement = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$hooks$2f$use$2d$effect$2d$event$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffectEvent"])({
        "Inspector.useEffectEvent[handleHoverElement]": (element)=>{
            var _a;
            const overlay = overlayRef.current;
            const codeInfo = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$inspect$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["getElementCodeInfo"])(element);
            const relativePath = codeInfo === null || codeInfo === void 0 ? void 0 : codeInfo.relativePath;
            const absolutePath = codeInfo === null || codeInfo === void 0 ? void 0 : codeInfo.absolutePath;
            const { fiber, name, title } = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$inspect$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["getElementInspect"])(element);
            (_a = overlay === null || overlay === void 0 ? void 0 : overlay.inspect) === null || _a === void 0 ? void 0 : _a.call(overlay, [
                element
            ], title, relativePath !== null && relativePath !== void 0 ? relativePath : absolutePath);
            onHoverElement === null || onHoverElement === void 0 ? void 0 : onHoverElement({
                element,
                fiber,
                codeInfo,
                name
            });
        }
    }["Inspector.useEffectEvent[handleHoverElement]"]);
    const handleClickElement = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$hooks$2f$use$2d$effect$2d$event$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffectEvent"])({
        "Inspector.useEffectEvent[handleClickElement]": (element)=>{
            deactivate();
            const codeInfo = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$inspect$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["getElementCodeInfo"])(element);
            const { fiber, name } = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$inspect$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["getElementInspect"])(element);
            onClickElement === null || onClickElement === void 0 ? void 0 : onClickElement({
                element,
                fiber,
                codeInfo,
                name
            });
            if (fiber && codeInfo) {
                onInspectElement === null || onInspectElement === void 0 ? void 0 : onInspectElement({
                    element,
                    fiber,
                    codeInfo,
                    name: name
                });
                if (!onInspectElement && !disableLaunchEditor) {
                    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$react$2d$dev$2d$inspector$40$2$2e$0$2e$1_$40$types$2b$react$40$19$2e$2$2e$10_eslint$40$9$2e$39$2e$2_jiti$40$2$2e$6$2e$1_$5f$react$40$19$2e$2$2e$3_typescr_gxvol7vbhklbcbuce4btw67rva$2f$node_modules$2f$react$2d$dev$2d$inspector$2f$es$2f$Inspector$2f$utils$2f$editor$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["gotoServerEditor"])(codeInfo);
                }
            }
        }
    }["Inspector.useEffectEvent[handleClickElement]"]);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "Inspector.useEffect": ()=>{
            const handleHotKeys = {
                "Inspector.useEffect.handleHotKeys": ()=>{
                    overlayRef.current ? deactivate() : activate();
                }
            }["Inspector.useEffect.handleHotKeys"];
            const bindKey = hotkey === null || disable ? null : hotkey || defaultHotkeys().join('+');
            if (bindKey) {
                // https://github.com/jaywcjlove/hotkeys
                (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$hotkeys$2d$js$40$3$2e$13$2e$15$2f$node_modules$2f$hotkeys$2d$js$2f$dist$2f$hotkeys$2e$esm$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"])(bindKey, handleHotKeys);
                return ({
                    "Inspector.useEffect": ()=>{
                        __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$hotkeys$2d$js$40$3$2e$13$2e$15$2f$node_modules$2f$hotkeys$2d$js$2f$dist$2f$hotkeys$2e$esm$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["default"].unbind(bindKey, handleHotKeys);
                    }
                })["Inspector.useEffect"];
            }
        }
    }["Inspector.useEffect"], [
        hotkey,
        disable
    ]);
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["jsx"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$jsx$2d$runtime$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["Fragment"], {
        children: children !== null && children !== void 0 ? children : null
    });
};
}),
"[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/compiled/react/cjs/react-jsx-dev-runtime.development.js [app-client] (ecmascript)", ((__turbopack_context__, module, exports) => {
"use strict";

var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$build$2f$polyfills$2f$process$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = /*#__PURE__*/ __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/build/polyfills/process.js [app-client] (ecmascript)");
/**
 * @license React
 * react-jsx-dev-runtime.development.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */ "use strict";
"production" !== ("TURBOPACK compile-time value", "development") && function() {
    function getComponentNameFromType(type) {
        if (null == type) return null;
        if ("function" === typeof type) return type.$$typeof === REACT_CLIENT_REFERENCE ? null : type.displayName || type.name || null;
        if ("string" === typeof type) return type;
        switch(type){
            case REACT_FRAGMENT_TYPE:
                return "Fragment";
            case REACT_PROFILER_TYPE:
                return "Profiler";
            case REACT_STRICT_MODE_TYPE:
                return "StrictMode";
            case REACT_SUSPENSE_TYPE:
                return "Suspense";
            case REACT_SUSPENSE_LIST_TYPE:
                return "SuspenseList";
            case REACT_ACTIVITY_TYPE:
                return "Activity";
            case REACT_VIEW_TRANSITION_TYPE:
                return "ViewTransition";
        }
        if ("object" === typeof type) switch("number" === typeof type.tag && console.error("Received an unexpected object in getComponentNameFromType(). This is likely a bug in React. Please file an issue."), type.$$typeof){
            case REACT_PORTAL_TYPE:
                return "Portal";
            case REACT_CONTEXT_TYPE:
                return type.displayName || "Context";
            case REACT_CONSUMER_TYPE:
                return (type._context.displayName || "Context") + ".Consumer";
            case REACT_FORWARD_REF_TYPE:
                var innerType = type.render;
                type = type.displayName;
                type || (type = innerType.displayName || innerType.name || "", type = "" !== type ? "ForwardRef(" + type + ")" : "ForwardRef");
                return type;
            case REACT_MEMO_TYPE:
                return innerType = type.displayName || null, null !== innerType ? innerType : getComponentNameFromType(type.type) || "Memo";
            case REACT_LAZY_TYPE:
                innerType = type._payload;
                type = type._init;
                try {
                    return getComponentNameFromType(type(innerType));
                } catch (x) {}
        }
        return null;
    }
    function testStringCoercion(value) {
        return "" + value;
    }
    function checkKeyStringCoercion(value) {
        try {
            testStringCoercion(value);
            var JSCompiler_inline_result = !1;
        } catch (e) {
            JSCompiler_inline_result = !0;
        }
        if (JSCompiler_inline_result) {
            JSCompiler_inline_result = console;
            var JSCompiler_temp_const = JSCompiler_inline_result.error;
            var JSCompiler_inline_result$jscomp$0 = "function" === typeof Symbol && Symbol.toStringTag && value[Symbol.toStringTag] || value.constructor.name || "Object";
            JSCompiler_temp_const.call(JSCompiler_inline_result, "The provided key is an unsupported type %s. This value must be coerced to a string before using it here.", JSCompiler_inline_result$jscomp$0);
            return testStringCoercion(value);
        }
    }
    function getTaskName(type) {
        if (type === REACT_FRAGMENT_TYPE) return "<>";
        if ("object" === typeof type && null !== type && type.$$typeof === REACT_LAZY_TYPE) return "<...>";
        try {
            var name = getComponentNameFromType(type);
            return name ? "<" + name + ">" : "<...>";
        } catch (x) {
            return "<...>";
        }
    }
    function getOwner() {
        var dispatcher = ReactSharedInternals.A;
        return null === dispatcher ? null : dispatcher.getOwner();
    }
    function UnknownOwner() {
        return Error("react-stack-top-frame");
    }
    function hasValidKey(config) {
        if (hasOwnProperty.call(config, "key")) {
            var getter = Object.getOwnPropertyDescriptor(config, "key").get;
            if (getter && getter.isReactWarning) return !1;
        }
        return void 0 !== config.key;
    }
    function defineKeyPropWarningGetter(props, displayName) {
        function warnAboutAccessingKey() {
            specialPropKeyWarningShown || (specialPropKeyWarningShown = !0, console.error("%s: `key` is not a prop. Trying to access it will result in `undefined` being returned. If you need to access the same value within the child component, you should pass it as a different prop. (https://react.dev/link/special-props)", displayName));
        }
        warnAboutAccessingKey.isReactWarning = !0;
        Object.defineProperty(props, "key", {
            get: warnAboutAccessingKey,
            configurable: !0
        });
    }
    function elementRefGetterWithDeprecationWarning() {
        var componentName = getComponentNameFromType(this.type);
        didWarnAboutElementRef[componentName] || (didWarnAboutElementRef[componentName] = !0, console.error("Accessing element.ref was removed in React 19. ref is now a regular prop. It will be removed from the JSX Element type in a future release."));
        componentName = this.props.ref;
        return void 0 !== componentName ? componentName : null;
    }
    function ReactElement(type, key, props, owner, debugStack, debugTask) {
        var refProp = props.ref;
        type = {
            $$typeof: REACT_ELEMENT_TYPE,
            type: type,
            key: key,
            props: props,
            _owner: owner
        };
        null !== (void 0 !== refProp ? refProp : null) ? Object.defineProperty(type, "ref", {
            enumerable: !1,
            get: elementRefGetterWithDeprecationWarning
        }) : Object.defineProperty(type, "ref", {
            enumerable: !1,
            value: null
        });
        type._store = {};
        Object.defineProperty(type._store, "validated", {
            configurable: !1,
            enumerable: !1,
            writable: !0,
            value: 0
        });
        Object.defineProperty(type, "_debugInfo", {
            configurable: !1,
            enumerable: !1,
            writable: !0,
            value: null
        });
        Object.defineProperty(type, "_debugStack", {
            configurable: !1,
            enumerable: !1,
            writable: !0,
            value: debugStack
        });
        Object.defineProperty(type, "_debugTask", {
            configurable: !1,
            enumerable: !1,
            writable: !0,
            value: debugTask
        });
        Object.freeze && (Object.freeze(type.props), Object.freeze(type));
        return type;
    }
    function jsxDEVImpl(type, config, maybeKey, isStaticChildren, debugStack, debugTask) {
        var children = config.children;
        if (void 0 !== children) if (isStaticChildren) if (isArrayImpl(children)) {
            for(isStaticChildren = 0; isStaticChildren < children.length; isStaticChildren++)validateChildKeys(children[isStaticChildren]);
            Object.freeze && Object.freeze(children);
        } else console.error("React.jsx: Static children should always be an array. You are likely explicitly calling React.jsxs or React.jsxDEV. Use the Babel transform instead.");
        else validateChildKeys(children);
        if (hasOwnProperty.call(config, "key")) {
            children = getComponentNameFromType(type);
            var keys = Object.keys(config).filter(function(k) {
                return "key" !== k;
            });
            isStaticChildren = 0 < keys.length ? "{key: someKey, " + keys.join(": ..., ") + ": ...}" : "{key: someKey}";
            didWarnAboutKeySpread[children + isStaticChildren] || (keys = 0 < keys.length ? "{" + keys.join(": ..., ") + ": ...}" : "{}", console.error('A props object containing a "key" prop is being spread into JSX:\n  let props = %s;\n  <%s {...props} />\nReact keys must be passed directly to JSX without using spread:\n  let props = %s;\n  <%s key={someKey} {...props} />', isStaticChildren, children, keys, children), didWarnAboutKeySpread[children + isStaticChildren] = !0);
        }
        children = null;
        void 0 !== maybeKey && (checkKeyStringCoercion(maybeKey), children = "" + maybeKey);
        hasValidKey(config) && (checkKeyStringCoercion(config.key), children = "" + config.key);
        if ("key" in config) {
            maybeKey = {};
            for(var propName in config)"key" !== propName && (maybeKey[propName] = config[propName]);
        } else maybeKey = config;
        children && defineKeyPropWarningGetter(maybeKey, "function" === typeof type ? type.displayName || type.name || "Unknown" : type);
        return ReactElement(type, children, maybeKey, getOwner(), debugStack, debugTask);
    }
    function validateChildKeys(node) {
        isValidElement(node) ? node._store && (node._store.validated = 1) : "object" === typeof node && null !== node && node.$$typeof === REACT_LAZY_TYPE && ("fulfilled" === node._payload.status ? isValidElement(node._payload.value) && node._payload.value._store && (node._payload.value._store.validated = 1) : node._store && (node._store.validated = 1));
    }
    function isValidElement(object) {
        return "object" === typeof object && null !== object && object.$$typeof === REACT_ELEMENT_TYPE;
    }
    var React = __turbopack_context__.r("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)"), REACT_ELEMENT_TYPE = Symbol.for("react.transitional.element"), REACT_PORTAL_TYPE = Symbol.for("react.portal"), REACT_FRAGMENT_TYPE = Symbol.for("react.fragment"), REACT_STRICT_MODE_TYPE = Symbol.for("react.strict_mode"), REACT_PROFILER_TYPE = Symbol.for("react.profiler"), REACT_CONSUMER_TYPE = Symbol.for("react.consumer"), REACT_CONTEXT_TYPE = Symbol.for("react.context"), REACT_FORWARD_REF_TYPE = Symbol.for("react.forward_ref"), REACT_SUSPENSE_TYPE = Symbol.for("react.suspense"), REACT_SUSPENSE_LIST_TYPE = Symbol.for("react.suspense_list"), REACT_MEMO_TYPE = Symbol.for("react.memo"), REACT_LAZY_TYPE = Symbol.for("react.lazy"), REACT_ACTIVITY_TYPE = Symbol.for("react.activity"), REACT_VIEW_TRANSITION_TYPE = Symbol.for("react.view_transition"), REACT_CLIENT_REFERENCE = Symbol.for("react.client.reference"), ReactSharedInternals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, hasOwnProperty = Object.prototype.hasOwnProperty, isArrayImpl = Array.isArray, createTask = console.createTask ? console.createTask : function() {
        return null;
    };
    React = {
        react_stack_bottom_frame: function(callStackForError) {
            return callStackForError();
        }
    };
    var specialPropKeyWarningShown;
    var didWarnAboutElementRef = {};
    var unknownOwnerDebugStack = React.react_stack_bottom_frame.bind(React, UnknownOwner)();
    var unknownOwnerDebugTask = createTask(getTaskName(UnknownOwner));
    var didWarnAboutKeySpread = {};
    exports.Fragment = REACT_FRAGMENT_TYPE;
    exports.jsxDEV = function(type, config, maybeKey, isStaticChildren) {
        var trackActualOwner = 1e4 > ReactSharedInternals.recentlyCreatedOwnerStacks++;
        if (trackActualOwner) {
            var previousStackTraceLimit = Error.stackTraceLimit;
            Error.stackTraceLimit = 10;
            var debugStackDEV = Error("react-stack-top-frame");
            Error.stackTraceLimit = previousStackTraceLimit;
        } else debugStackDEV = unknownOwnerDebugStack;
        return jsxDEVImpl(type, config, maybeKey, isStaticChildren, debugStackDEV, trackActualOwner ? createTask(getTaskName(type)) : unknownOwnerDebugTask);
    };
}();
}),
"[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/compiled/react/jsx-dev-runtime.js [app-client] (ecmascript)", ((__turbopack_context__, module, exports) => {
"use strict";

var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$next$40$16$2e$1$2e$1_$40$babel$2b$core$40$7$2e$28$2e$6_react$2d$dom$40$19$2e$2$2e$3_react$40$19$2e$2$2e$3_$5f$react$40$19$2e$2$2e$3$2f$node_modules$2f$next$2f$dist$2f$build$2f$polyfills$2f$process$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = /*#__PURE__*/ __turbopack_context__.i("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/build/polyfills/process.js [app-client] (ecmascript)");
'use strict';
if ("TURBOPACK compile-time falsy", 0) //TURBOPACK unreachable
;
else {
    module.exports = __turbopack_context__.r("[project]/node_modules/.pnpm/next@16.1.1_@babel+core@7.28.6_react-dom@19.2.3_react@19.2.3__react@19.2.3/node_modules/next/dist/compiled/react/cjs/react-jsx-dev-runtime.development.js [app-client] (ecmascript)");
}
}),
]);

//# sourceMappingURL=_847956a1._.js.map