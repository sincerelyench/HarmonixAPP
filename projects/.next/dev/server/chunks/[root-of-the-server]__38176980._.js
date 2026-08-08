module.exports = [
"[externals]/fs/promises [external] (fs/promises, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("fs/promises", () => require("fs/promises"));

module.exports = mod;
}),
"[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/1~461.mjs [app-route] (ecmascript) <locals>", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([]);
var __TURBOPACK__imported__module__$5b$externals$5d2f$fs$2f$promises__$5b$external$5d$__$28$fs$2f$promises$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/fs/promises [external] (fs/promises, cjs)");
;
}),
"[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/1~462.mjs [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

return __turbopack_context__.a(async (__turbopack_handle_async_dependencies__, __turbopack_async_result__) => { try {

__turbopack_context__.s([
    "getSSOTokenFilepath",
    ()=>getSSOTokenFilepath,
    "getSSOTokenFromFile",
    ()=>getSSOTokenFromFile,
    "tokenIntercept",
    ()=>_
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$rslib$2d$runtime$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/rslib-runtime.mjs [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/131.mjs [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$461$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/1~461.mjs [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$externals$5d2f$fs$2f$promises__$5b$external$5d$__$28$fs$2f$promises$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/fs/promises [external] (fs/promises, cjs)");
var __turbopack_async_dependencies__ = __turbopack_handle_async_dependencies__([
    __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__
]);
[__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__] = __turbopack_async_dependencies__.then ? (await __turbopack_async_dependencies__)() : __turbopack_async_dependencies__;
;
;
;
let r = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$rslib$2d$runtime$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__["__webpack_require__"])("crypto"), S = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$rslib$2d$runtime$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__["__webpack_require__"])("path"), getSSOTokenFilepath = (e)=>{
    let o = (0, r.createHash)("sha1").update(e).digest("hex");
    return (0, S.join)((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getHomeDir"])(), ".aws", "sso", "cache", `${o}.json`);
}, _ = {}, getSSOTokenFromFile = async (e)=>{
    if (_[e]) return _[e];
    let t = getSSOTokenFilepath(e);
    return JSON.parse(await (0, __TURBOPACK__imported__module__$5b$externals$5d2f$fs$2f$promises__$5b$external$5d$__$28$fs$2f$promises$2c$__cjs$29$__["readFile"])(t, "utf8"));
};
;
__turbopack_async_result__();
} catch(e) { __turbopack_async_result__(e); } }, false);}),
"[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/1~23.mjs [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

return __turbopack_context__.a(async (__turbopack_handle_async_dependencies__, __turbopack_async_result__) => { try {

__turbopack_context__.s([
    "parseKnownFiles",
    ()=>parseKnownFiles
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/131.mjs [app-route] (ecmascript) <locals>");
var __turbopack_async_dependencies__ = __turbopack_handle_async_dependencies__([
    __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__
]);
[__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__] = __turbopack_async_dependencies__.then ? (await __turbopack_async_dependencies__)() : __turbopack_async_dependencies__;
;
let parseKnownFiles = async (t)=>{
    let r = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["loadSharedConfigFiles"])(t);
    return ((...e)=>{
        let t = {};
        for (let r of e)for (let [e, i] of Object.entries(r))void 0 !== t[e] ? Object.assign(t[e], i) : t[e] = i;
        return t;
    })(r.configFile, r.credentialsFile);
};
;
__turbopack_async_result__();
} catch(e) { __turbopack_async_result__(e); } }, false);}),
"[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/1~390.mjs [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

return __turbopack_context__.a(async (__turbopack_handle_async_dependencies__, __turbopack_async_result__) => { try {

__turbopack_context__.s([
    "fromSSO",
    ()=>fromSSO
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$rslib$2d$runtime$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/rslib-runtime.mjs [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/131.mjs [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$462$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/1~462.mjs [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$23$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/1~23.mjs [app-route] (ecmascript)");
var __turbopack_async_dependencies__ = __turbopack_handle_async_dependencies__([
    __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__,
    __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$462$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__,
    __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$23$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__
]);
[__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$462$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$23$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__] = __turbopack_async_dependencies__.then ? (await __turbopack_async_dependencies__)() : __turbopack_async_dependencies__;
;
;
;
;
let getSsoSessionData = (e)=>Object.entries(e).filter(([e])=>e.startsWith(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["profile_IniSectionType"].SSO_SESSION + ".")).reduce((e, [t, o])=>({
            ...e,
            [t.substring(t.indexOf(".") + 1)]: o
        }), {}), swallowError = ()=>({}), loadSsoSessionData = async (e = {})=>(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["readFile"])(e.configFilepath ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getConfigFilepath"])()).then(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["parseIni"]).then(getSsoSessionData).catch(swallowError);
class S extends __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["ProviderError"] {
    name = "TokenProviderError";
    constructor(e, t = !0){
        super(e, t), Object.setPrototypeOf(this, S.prototype);
    }
}
let p = "To refresh this SSO session run 'aws sso login' with the corresponding profile.", getSsoOidcClient = async (e, t = {}, o)=>{
    let { SSOOIDCClient: i } = await __turbopack_context__.A("[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/1~45.mjs [app-route] (ecmascript, async loader)").then((e)=>({
            SSOOIDCClient: e.SSOOIDCClient
        })), coalesce = (e)=>t.clientConfig?.[e] ?? t.parentClientConfig?.[e] ?? o?.[e];
    return new i(Object.assign({}, t.clientConfig ?? {}, {
        region: e ?? t.clientConfig?.region,
        logger: coalesce("logger"),
        userAgentAppId: coalesce("userAgentAppId")
    }));
}, getNewSsoOidcToken = async (e, t, o = {}, i)=>{
    let { CreateTokenCommand: n } = await __turbopack_context__.A("[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/1~45.mjs [app-route] (ecmascript, async loader)").then((e)=>({
            CreateTokenCommand: e.CreateTokenCommand
        }));
    return (await getSsoOidcClient(t, o, i)).send(new n({
        clientId: e.clientId,
        clientSecret: e.clientSecret,
        refreshToken: e.refreshToken,
        grantType: "refresh_token"
    }));
}, validateTokenExpiry = (e)=>{
    if (e.expiration && e.expiration.getTime() < Date.now()) throw new S(`Token is expired. ${p}`, !1);
}, validateTokenKey = (e, t, o = !1)=>{
    if (void 0 === t) throw new S(`Value not present for '${e}' in SSO Token${o ? ". Cannot refresh" : ""}. ${p}`, !1);
}, { writeFile: d } = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$rslib$2d$runtime$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__["__webpack_require__"])("fs").promises, w = new Date(0), resolveSSOCredentials = async ({ ssoStartUrl: e, ssoSession: t, ssoAccountId: o, ssoRegion: s, ssoRoleName: a, ssoClient: l, clientConfig: h, parentClientConfig: _, callerClientConfig: C, profile: u, filepath: k, configFilepath: m, ignoreCache: T, logger: y })=>{
    let O, x, A = "To refresh this SSO session run aws sso login with the corresponding profile.";
    if (t) try {
        let e = await ((e = {})=>async ({ callerClientConfig: t } = {})=>{
                let o;
                e.logger?.debug("@aws-sdk/token-providers - fromSso");
                let n = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$23$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseKnownFiles"])(e), r = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getProfileName"])({
                    profile: e.profile ?? t?.profile
                }), s = n[r];
                if (s) {
                    if (!s.sso_session) throw new S(`Profile '${r}' is missing required property 'sso_session'.`);
                } else throw new S(`Profile '${r}' could not be found in shared credentials file.`, !1);
                let a = s.sso_session, l = (await loadSsoSessionData(e))[a];
                if (!l) throw new S(`Sso session '${a}' could not be found in shared credentials file.`, !1);
                for (let e of [
                    "sso_start_url",
                    "sso_region"
                ])if (!l[e]) throw new S(`Sso session '${a}' is missing required property '${e}'.`, !1);
                l.sso_start_url;
                let h = l.sso_region;
                try {
                    o = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$462$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getSSOTokenFromFile"])(a);
                } catch (e) {
                    throw new S(`The SSO session token associated with profile=${r} was not found or is invalid. ${p}`, !1);
                }
                validateTokenKey("accessToken", o.accessToken), validateTokenKey("expiresAt", o.expiresAt);
                let { accessToken: _, expiresAt: C } = o, u = {
                    token: _,
                    expiration: new Date(C)
                };
                if (u.expiration.getTime() - Date.now() > 3e5) return u;
                if (Date.now() - w.getTime() < 3e4) return validateTokenExpiry(u), u;
                validateTokenKey("clientId", o.clientId, !0), validateTokenKey("clientSecret", o.clientSecret, !0), validateTokenKey("refreshToken", o.refreshToken, !0);
                try {
                    w.setTime(Date.now());
                    let i = await getNewSsoOidcToken(o, h, e, t);
                    validateTokenKey("accessToken", i.accessToken), validateTokenKey("expiresIn", i.expiresIn);
                    let n = new Date(Date.now() + 1e3 * i.expiresIn);
                    try {
                        var k;
                        let e;
                        await (k = {
                            ...o,
                            accessToken: i.accessToken,
                            expiresAt: n.toISOString(),
                            refreshToken: i.refreshToken
                        }, e = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$462$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getSSOTokenFilepath"])(a), d(e, JSON.stringify(k, null, 2)));
                    } catch (e) {}
                    return {
                        token: i.accessToken,
                        expiration: n
                    };
                } catch (e) {
                    return validateTokenExpiry(u), u;
                }
            })({
            profile: u,
            filepath: k,
            configFilepath: m,
            ignoreCache: T
        })();
        O = {
            accessToken: e.token,
            expiresAt: new Date(e.expiration).toISOString()
        };
    } catch (e) {
        throw new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["CredentialsProviderError"](e.message, {
            tryNextLink: !1,
            logger: y
        });
    }
    else try {
        O = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$462$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getSSOTokenFromFile"])(e);
    } catch (e) {
        throw new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["CredentialsProviderError"](`The SSO session associated with this profile is invalid. ${A}`, {
            tryNextLink: !1,
            logger: y
        });
    }
    if (new Date(O.expiresAt).getTime() - Date.now() <= 0) throw new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["CredentialsProviderError"](`The SSO session associated with this profile has expired. ${A}`, {
        tryNextLink: !1,
        logger: y
    });
    let { accessToken: N } = O, { SSOClient: I, GetRoleCredentialsCommand: v } = await __turbopack_context__.A("[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/1~967.mjs [app-route] (ecmascript, async loader)").then((e)=>({
            SSOClient: e.SSOClient,
            GetRoleCredentialsCommand: e.GetRoleCredentialsCommand
        })), K = l || new I(Object.assign({}, h ?? {}, {
        logger: h?.logger ?? C?.logger ?? _?.logger,
        region: h?.region ?? s,
        userAgentAppId: h?.userAgentAppId ?? C?.userAgentAppId ?? _?.userAgentAppId
    }));
    try {
        x = await K.send(new v({
            accountId: o,
            roleName: a,
            accessToken: N
        }));
    } catch (e) {
        throw new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["CredentialsProviderError"](e, {
            tryNextLink: !1,
            logger: y
        });
    }
    let { roleCredentials: { accessKeyId: D, secretAccessKey: E, sessionToken: $, expiration: R, credentialScope: P, accountId: L } = {} } = x;
    if (!D || !E || !$ || !R) throw new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["CredentialsProviderError"]("SSO returns an invalid temporary credential.", {
        tryNextLink: !1,
        logger: y
    });
    let b = {
        accessKeyId: D,
        secretAccessKey: E,
        sessionToken: $,
        expiration: new Date(R),
        ...P && {
            credentialScope: P
        },
        ...L && {
            accountId: L
        }
    };
    return t ? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["setCredentialFeature"])(b, "CREDENTIALS_SSO", "s") : (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["setCredentialFeature"])(b, "CREDENTIALS_SSO_LEGACY", "u"), b;
}, fromSSO = (e = {})=>async ({ callerClientConfig: t } = {})=>{
        e.logger?.debug("@aws-sdk/credential-provider-sso - fromSSO");
        let { ssoStartUrl: o, ssoAccountId: r, ssoRegion: s, ssoRoleName: a, ssoSession: l } = e, { ssoClient: g } = e, c = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getProfileName"])({
            profile: e.profile ?? t?.profile
        });
        if (o || r || s || a || l) if (o && r && s && a) return resolveSSOCredentials({
            ssoStartUrl: o,
            ssoSession: l,
            ssoAccountId: r,
            ssoRegion: s,
            ssoRoleName: a,
            ssoClient: g,
            clientConfig: e.clientConfig,
            parentClientConfig: e.parentClientConfig,
            callerClientConfig: e.callerClientConfig,
            profile: c,
            filepath: e.filepath,
            configFilepath: e.configFilepath,
            ignoreCache: e.ignoreCache,
            logger: e.logger
        });
        else throw new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["CredentialsProviderError"]('Incomplete configuration. The fromSSO() argument hash must include "ssoStartUrl", "ssoAccountId", "ssoRegion", "ssoRoleName"', {
            tryNextLink: !1,
            logger: e.logger
        });
        {
            let t = (await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$23$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseKnownFiles"])(e))[c];
            if (!t) throw new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["CredentialsProviderError"](`Profile ${c} was not found.`, {
                logger: e.logger
            });
            if (!(t && ("string" == typeof t.sso_start_url || "string" == typeof t.sso_account_id || "string" == typeof t.sso_session || "string" == typeof t.sso_region || "string" == typeof t.sso_role_name))) throw new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["CredentialsProviderError"](`Profile ${c} is not configured with SSO credentials.`, {
                logger: e.logger
            });
            if (t?.sso_session) {
                let i = (await loadSsoSessionData(e))[t.sso_session], r = ` configurations in profile ${c} and sso-session ${t.sso_session}`;
                if (s && s !== i.sso_region) throw new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["CredentialsProviderError"]("Conflicting SSO region" + r, {
                    tryNextLink: !1,
                    logger: e.logger
                });
                if (o && o !== i.sso_start_url) throw new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["CredentialsProviderError"]("Conflicting SSO start_url" + r, {
                    tryNextLink: !1,
                    logger: e.logger
                });
                t.sso_region = i.sso_region, t.sso_start_url = i.sso_start_url;
            }
            let { sso_start_url: i, sso_account_id: r, sso_region: a, sso_role_name: l, sso_session: S } = ((e, t)=>{
                let { sso_start_url: o, sso_account_id: i, sso_region: r, sso_role_name: s } = e;
                if (!o || !i || !r || !s) throw new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["CredentialsProviderError"](`Profile is configured with invalid SSO credentials. Required parameters "sso_account_id", "sso_region", "sso_role_name", "sso_start_url". Got ${Object.keys(e).join(", ")}
Reference: https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sso.html`, {
                    tryNextLink: !1,
                    logger: t
                });
                return e;
            })(t, e.logger);
            return resolveSSOCredentials({
                ssoStartUrl: i,
                ssoSession: S,
                ssoAccountId: r,
                ssoRegion: a,
                ssoRoleName: l,
                ssoClient: g,
                clientConfig: e.clientConfig,
                parentClientConfig: e.parentClientConfig,
                callerClientConfig: e.callerClientConfig,
                profile: c,
                filepath: e.filepath,
                configFilepath: e.configFilepath,
                ignoreCache: e.ignoreCache,
                logger: e.logger
            });
        }
    };
;
__turbopack_async_result__();
} catch(e) { __turbopack_async_result__(e); } }, false);}),
];

//# sourceMappingURL=%5Broot-of-the-server%5D__38176980._.js.map