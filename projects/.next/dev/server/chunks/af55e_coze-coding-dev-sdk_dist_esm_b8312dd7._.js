module.exports = [
"[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/1~489.mjs [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "NoAuthSigner",
    ()=>n
]);
class n {
    async sign(n, r, s) {
        return n;
    }
}
;
}),
"[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/1~300.mjs [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

return __turbopack_context__.a(async (__turbopack_handle_async_dependencies__, __turbopack_async_result__) => { try {

__turbopack_context__.s([
    "AwsRestJsonProtocol",
    ()=>E
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/131.mjs [app-route] (ecmascript) <locals>");
var __turbopack_async_dependencies__ = __turbopack_handle_async_dependencies__([
    __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__
]);
[__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__] = __turbopack_async_dependencies__.then ? (await __turbopack_async_dependencies__)() : __turbopack_async_dependencies__;
;
function jsonReviver(e, t, r) {
    if (r?.source) {
        let e = r.source;
        if ("number" == typeof t && (t > Number.MAX_SAFE_INTEGER || t < Number.MIN_SAFE_INTEGER || e !== String(t))) return e.includes(".") ? new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NumericValue"](e, "bigDecimal") : BigInt(e);
    }
    return t;
}
class j extends __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["SerdeContextConfig"] {
    settings;
    constructor(e){
        super(), this.settings = e;
    }
    async read(e, t) {
        let r;
        return this._read(e, "string" == typeof t ? JSON.parse(t, jsonReviver) : await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["collect_stream_body_collectBody"])(t, r = this.serdeContext).then((e)=>(r?.utf8Encoder ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["dist_es_toUtf8_toUtf8"])(e)).then((e)=>{
            if (e.length) try {
                return JSON.parse(e);
            } catch (t) {
                throw t?.name === "SyntaxError" && Object.defineProperty(t, "$responseBodyText", {
                    value: e
                }), t;
            }
            return {};
        }));
    }
    readObject(e, t) {
        return this._read(e, t);
    }
    _read(s, n) {
        let a = null !== n && "object" == typeof n, c = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NormalizedSchema"].of(s);
        if (a) {
            if (c.isStructSchema()) {
                let e, r = c.isUnionSchema(), s = {};
                for (let [i, a] of (r && (e = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["UnionSerde"](n, s)), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["deserializingStructIterator"])(c, n, !!this.settings.jsonName && "jsonName"))){
                    let t = this.settings.jsonName ? a.getMergedTraits().jsonName ?? i : i;
                    r && e.mark(t), null != n[t] && (s[i] = this._read(a, n[t]));
                }
                return r && e.writeUnknown(), s;
            }
            if (Array.isArray(n) && c.isListSchema()) {
                let e = c.getValueSchema(), t = [], r = !!c.getMergedTraits().sparse;
                for (let s of n)(r || null != s) && t.push(this._read(e, s));
                return t;
            }
            if (c.isMapSchema()) {
                let e = c.getValueSchema(), t = {}, r = !!c.getMergedTraits().sparse;
                for (let [s, i] of Object.entries(n))(r || null != i) && (t[s] = this._read(e, i));
                return t;
            }
        }
        if (c.isBlobSchema() && "string" == typeof n) return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["fromBase64"])(n);
        let l = c.getMergedTraits().mediaType;
        if (c.isStringSchema() && "string" == typeof n && l) return "application/json" === l || l.endsWith("+json") ? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["lazy_json_LazyJsonString"].from(n) : n;
        if (c.isTimestampSchema() && null != n) switch((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["determineTimestampFormat"])(c, this.settings)){
            case 5:
                return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["parseRfc3339DateTimeWithOffset"])(n);
            case 6:
                return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["parseRfc7231DateTime"])(n);
            case 7:
                return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["parseEpochTimestamp"])(n);
            default:
                return console.warn("Missing timestamp format, parsing value with Date constructor:", n), new Date(n);
        }
        if (c.isBigIntegerSchema() && ("number" == typeof n || "string" == typeof n)) return BigInt(n);
        if (c.isBigDecimalSchema() && void 0 != n) return n instanceof __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NumericValue"] ? n : "bigDecimal" === n.type && "string" in n ? new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NumericValue"](n.string, n.type) : new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NumericValue"](String(n), "bigDecimal");
        if (c.isNumericSchema() && "string" == typeof n) {
            switch(n){
                case "Infinity":
                    return 1 / 0;
                case "-Infinity":
                    return -1 / 0;
                case "NaN":
                    return NaN;
            }
            return n;
        }
        if (c.isDocumentSchema()) if (!a) return structuredClone(n);
        else {
            let e = Array.isArray(n) ? [] : {};
            for (let [t, r] of Object.entries(n))r instanceof __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NumericValue"] ? e[t] = r : e[t] = this._read(c, r);
            return e;
        }
        return n;
    }
}
let x = String.fromCharCode(925);
class C {
    values = new Map;
    counter = 0;
    stage = 0;
    createReplacer() {
        if (1 === this.stage) throw Error("@aws-sdk/core/protocols - JsonReplacer already created.");
        if (2 === this.stage) throw Error("@aws-sdk/core/protocols - JsonReplacer exhausted.");
        return this.stage = 1, (e, t)=>{
            if (t instanceof __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NumericValue"]) {
                let e = `${x + "nv" + this.counter++}_` + t.string;
                return this.values.set(`"${e}"`, t.string), e;
            }
            if ("bigint" == typeof t) {
                let e = t.toString(), r = `${x + "b" + this.counter++}_` + e;
                return this.values.set(`"${r}"`, e), r;
            }
            return t;
        };
    }
    replaceInJson(e) {
        if (0 === this.stage) throw Error("@aws-sdk/core/protocols - JsonReplacer not created yet.");
        if (2 === this.stage) throw Error("@aws-sdk/core/protocols - JsonReplacer exhausted.");
        if (this.stage = 2, 0 === this.counter) return e;
        for (let [t, r] of this.values)e = e.replace(t, r);
        return e;
    }
}
class N extends __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["SerdeContextConfig"] {
    settings;
    buffer;
    useReplacer = !1;
    rootSchema;
    constructor(e){
        super(), this.settings = e;
    }
    write(e, t) {
        this.rootSchema = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NormalizedSchema"].of(e), this.buffer = this._write(this.rootSchema, t);
    }
    writeDiscriminatedDocument(e, t) {
        this.write(e, t), "object" == typeof this.buffer && (this.buffer.__type = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NormalizedSchema"].of(e).getName(!0));
    }
    flush() {
        let { rootSchema: e, useReplacer: t } = this;
        if (this.rootSchema = void 0, this.useReplacer = !1, e?.isStructSchema() || e?.isDocumentSchema()) {
            if (!t) return JSON.stringify(this.buffer);
            let e = new C;
            return e.replaceInJson(JSON.stringify(this.buffer, e.createReplacer(), 0));
        }
        return this.buffer;
    }
    _write(t, r, s) {
        let a = null !== r && "object" == typeof r, o = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NormalizedSchema"].of(t);
        if (a) {
            if (o.isStructSchema()) {
                let e = {};
                for (let [t, s] of (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["serializingStructIterator"])(o, r)){
                    let i = this._write(s, r[t], o);
                    if (void 0 !== i) {
                        let r = s.getMergedTraits().jsonName;
                        e[this.settings.jsonName ? r ?? t : t] = i;
                    }
                }
                if (o.isUnionSchema() && 0 === Object.keys(e).length) {
                    let { $unknown: t } = r;
                    if (Array.isArray(t)) {
                        let [r, s] = t;
                        e[r] = this._write(15, s);
                    }
                }
                return e;
            }
            if (Array.isArray(r) && o.isListSchema()) {
                let e = o.getValueSchema(), t = [], s = !!o.getMergedTraits().sparse;
                for (let i of r)(s || null != i) && t.push(this._write(e, i));
                return t;
            }
            if (o.isMapSchema()) {
                let e = o.getValueSchema(), t = {}, s = !!o.getMergedTraits().sparse;
                for (let [i, n] of Object.entries(r))(s || null != n) && (t[i] = this._write(e, n));
                return t;
            }
            if (r instanceof Uint8Array && (o.isBlobSchema() || o.isDocumentSchema())) return o === this.rootSchema ? r : (this.serdeContext?.base64Encoder ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["toBase64"])(r);
            if (r instanceof Date && (o.isTimestampSchema() || o.isDocumentSchema())) switch((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["determineTimestampFormat"])(o, this.settings)){
                case 5:
                    return r.toISOString().replace(".000Z", "Z");
                case 6:
                    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["dateToUtcString"])(r);
                case 7:
                    return r.getTime() / 1e3;
                default:
                    return console.warn("Missing timestamp format, using epoch seconds", r), r.getTime() / 1e3;
            }
            r instanceof __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NumericValue"] && (this.useReplacer = !0);
        }
        if (!(null === r && s?.isStructSchema())) {
            if (o.isStringSchema()) {
                if (void 0 === r && o.isIdempotencyToken()) return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["v4"])();
                let e = o.getMergedTraits().mediaType;
                return null != r && e && ("application/json" === e || e.endsWith("+json")) ? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["lazy_json_LazyJsonString"].from(r) : r;
            }
            if ("number" == typeof r && o.isNumericSchema()) return Math.abs(r) === 1 / 0 || isNaN(r) ? String(r) : r;
            if ("string" == typeof r && o.isBlobSchema()) return o === this.rootSchema ? r : (this.serdeContext?.base64Encoder ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["toBase64"])(r);
            if ("bigint" == typeof r && (this.useReplacer = !0), o.isDocumentSchema()) if (!a) return structuredClone(r);
            else {
                let e = Array.isArray(r) ? [] : {};
                for (let [t, s] of Object.entries(r))s instanceof __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NumericValue"] ? (this.useReplacer = !0, e[t] = s) : e[t] = this._write(o, s);
                return e;
            }
            return r;
        }
    }
}
class T extends __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["SerdeContextConfig"] {
    settings;
    constructor(e){
        super(), this.settings = e;
    }
    createSerializer() {
        let e = new N(this.settings);
        return e.setSerdeContext(this.serdeContext), e;
    }
    createDeserializer() {
        let e = new j(this.settings);
        return e.setSerdeContext(this.serdeContext), e;
    }
}
class E extends __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["HttpBindingProtocol"] {
    serializer;
    deserializer;
    codec;
    mixin = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["ProtocolLib"];
    constructor({ defaultNamespace: e }){
        super({
            defaultNamespace: e
        });
        let t = {
            timestampFormat: {
                useTrait: !0,
                default: 7
            },
            httpBindings: !0,
            jsonName: !0
        };
        this.codec = new T(t), this.serializer = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["HttpInterceptingShapeSerializer"](this.codec.createSerializer(), t), this.deserializer = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["HttpInterceptingShapeDeserializer"](this.codec.createDeserializer(), t);
    }
    getShapeId() {
        return "aws.protocols#restJson1";
    }
    getPayloadCodec() {
        return this.codec;
    }
    setSerdeContext(e) {
        this.codec.setSerdeContext(e), super.setSerdeContext(e);
    }
    async serializeRequest(e, t, r) {
        let s = await super.serializeRequest(e, t, r), i = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NormalizedSchema"].of(e.input);
        if (!s.headers["content-type"]) {
            let e = this.mixin.resolveRestContentType(this.getDefaultContentType(), i);
            e && (s.headers["content-type"] = e);
        }
        return null == s.body && s.headers["content-type"] === this.getDefaultContentType() && (s.body = "{}"), s;
    }
    async deserializeResponse(e, t, r) {
        let s = await super.deserializeResponse(e, t, r);
        for (let [t, r] of __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NormalizedSchema"].of(e.output).structIterator())!r.getMemberTraits().httpPayload || t in s || (s[t] = null);
        return s;
    }
    async handleError(e, t, r, s, i) {
        let n = ((e, t)=>{
            let findKey = (e, t)=>Object.keys(e).find((e)=>e.toLowerCase() === t.toLowerCase()), sanitizeErrorCode = (e)=>{
                let t = e;
                return "number" == typeof t && (t = t.toString()), t.indexOf(",") >= 0 && (t = t.split(",")[0]), t.indexOf(":") >= 0 && (t = t.split(":")[0]), t.indexOf("#") >= 0 && (t = t.split("#")[1]), t;
            }, r = findKey(e.headers, "x-amzn-errortype");
            if (void 0 !== r) return sanitizeErrorCode(e.headers[r]);
            if (t && "object" == typeof t) {
                let e = findKey(t, "code");
                if (e && void 0 !== t[e]) return sanitizeErrorCode(t[e]);
                if (void 0 !== t.__type) return sanitizeErrorCode(t.__type);
            }
        })(r, s) ?? "Unknown", { errorSchema: a, errorMetadata: o } = await this.mixin.getErrorSchemaOrThrowBaseException(n, this.options.defaultNamespace, r, s, i), c = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NormalizedSchema"].of(a), u = s.message ?? s.Message ?? "Unknown", l = new (__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["TypeRegistry"].for(a[1]).getErrorCtor(a) ?? Error)(u);
        await this.deserializeHttpMessage(a, t, r, s);
        let f = {};
        for (let [e, t] of c.structIterator()){
            let r = t.getMergedTraits().jsonName ?? e;
            f[e] = this.codec.createDeserializer().readObject(t, s[r]);
        }
        throw this.mixin.decorateServiceException(Object.assign(l, o, {
            $fault: c.getMergedTraits().error,
            message: u
        }, f), s);
    }
    getDefaultContentType() {
        return "application/json";
    }
}
;
__turbopack_async_result__();
} catch(e) { __turbopack_async_result__(e); } }, false);}),
"[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/1~967.mjs [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

return __turbopack_context__.a(async (__turbopack_handle_async_dependencies__, __turbopack_async_result__) => { try {

__turbopack_context__.s([
    "GetRoleCredentialsCommand",
    ()=>e_,
    "SSOClient",
    ()=>e1
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/131.mjs [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$489$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/1~489.mjs [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$300$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/coze-coding-dev-sdk@0.7.24_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/coze-coding-dev-sdk/dist/esm/1~300.mjs [app-route] (ecmascript)");
var __turbopack_async_dependencies__ = __turbopack_handle_async_dependencies__([
    __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__,
    __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$300$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__
]);
[__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$300$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__] = __turbopack_async_dependencies__.then ? (await __turbopack_async_dependencies__)() : __turbopack_async_dependencies__;
;
;
;
let ea = {
    UseFIPS: {
        type: "builtInParams",
        name: "useFipsEndpoint"
    },
    Endpoint: {
        type: "builtInParams",
        name: "endpoint"
    },
    Region: {
        type: "builtInParams",
        name: "region"
    },
    UseDualStack: {
        type: "builtInParams",
        name: "useDualstackEndpoint"
    }
};
class ec extends __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["ServiceException"] {
    constructor(e){
        super(e), Object.setPrototypeOf(this, ec.prototype);
    }
}
class ep extends ec {
    name = "InvalidRequestException";
    $fault = "client";
    constructor(e){
        super({
            name: "InvalidRequestException",
            $fault: "client",
            ...e
        }), Object.setPrototypeOf(this, ep.prototype);
    }
}
class eu extends ec {
    name = "ResourceNotFoundException";
    $fault = "client";
    constructor(e){
        super({
            name: "ResourceNotFoundException",
            $fault: "client",
            ...e
        }), Object.setPrototypeOf(this, eu.prototype);
    }
}
class ed extends ec {
    name = "TooManyRequestsException";
    $fault = "client";
    constructor(e){
        super({
            name: "TooManyRequestsException",
            $fault: "client",
            ...e
        }), Object.setPrototypeOf(this, ed.prototype);
    }
}
class el extends ec {
    name = "UnauthorizedException";
    $fault = "client";
    constructor(e){
        super({
            name: "UnauthorizedException",
            $fault: "client",
            ...e
        }), Object.setPrototypeOf(this, el.prototype);
    }
}
let eh = "client", em = "error", ef = "httpError", eg = "httpQuery", eS = "message", ey = "smithy.ts.sdk.synthetic.com.amazonaws.sso", eP = "com.amazonaws.sso";
var ev = [
    0,
    eP,
    "AccessTokenType",
    8,
    0
], eA = [
    0,
    eP,
    "SecretAccessKeyType",
    8,
    0
], eE = [
    0,
    eP,
    "SessionTokenType",
    8,
    0
], eR = [
    3,
    eP,
    "GetRoleCredentialsRequest",
    0,
    [
        "roleName",
        "accountId",
        "accessToken"
    ],
    [
        [
            0,
            {
                [eg]: "role_name"
            }
        ],
        [
            0,
            {
                [eg]: "account_id"
            }
        ],
        [
            ()=>ev,
            {
                httpHeader: "x-amz-sso_bearer_token"
            }
        ]
    ]
], ex = [
    3,
    eP,
    "GetRoleCredentialsResponse",
    0,
    [
        "roleCredentials"
    ],
    [
        [
            ()=>ek,
            0
        ]
    ]
], eI = [
    -3,
    eP,
    "InvalidRequestException",
    {
        [em]: eh,
        [ef]: 400
    },
    [
        eS
    ],
    [
        0
    ]
];
__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["TypeRegistry"].for(eP).registerError(eI, ep);
var eb = [
    -3,
    eP,
    "ResourceNotFoundException",
    {
        [em]: eh,
        [ef]: 404
    },
    [
        eS
    ],
    [
        0
    ]
];
__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["TypeRegistry"].for(eP).registerError(eb, eu);
var ek = [
    3,
    eP,
    "RoleCredentials",
    0,
    [
        "accessKeyId",
        "secretAccessKey",
        "sessionToken",
        "expiration"
    ],
    [
        0,
        [
            ()=>eA,
            0
        ],
        [
            ()=>eE,
            0
        ],
        1
    ]
], ew = [
    -3,
    eP,
    "TooManyRequestsException",
    {
        [em]: eh,
        [ef]: 429
    },
    [
        eS
    ],
    [
        0
    ]
];
__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["TypeRegistry"].for(eP).registerError(ew, ed);
var eC = [
    -3,
    eP,
    "UnauthorizedException",
    {
        [em]: eh,
        [ef]: 401
    },
    [
        eS
    ],
    [
        0
    ]
];
__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["TypeRegistry"].for(eP).registerError(eC, el);
var eO = [
    -3,
    ey,
    "SSOServiceException",
    0,
    [],
    []
];
__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["TypeRegistry"].for(ey).registerError(eO, ec);
var eD = [
    9,
    eP,
    "GetRoleCredentials",
    {
        http: [
            "GET",
            "/federation/credentials",
            200
        ]
    },
    ()=>eR,
    ()=>ex
];
class e_ extends __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["command_Command"].classBuilder().ep(ea).m(function(e, t, r, s) {
    return [
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getEndpointPlugin"])(r, e.getEndpointParameterInstructions())
    ];
}).s("SWBPortalService", "GetRoleCredentials", {}).n("SSOClient", "GetRoleCredentialsCommand").sc(eD).build() {
}
let defaultSSOHttpAuthSchemeParametersProvider = async (e, t, s)=>({
        operation: (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getSmithyContext"])(t).operation,
        region: await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["normalizeProvider"])(e.region)() || (()=>{
            throw Error("expected `region` to be configured for `aws.auth#sigv4`");
        })()
    });
function createAwsAuthSigv4HttpAuthOption(e) {
    return {
        schemeId: "aws.auth#sigv4",
        signingProperties: {
            name: "awsssoportal",
            region: e.region
        },
        propertiesExtractor: (e, t)=>({
                signingProperties: {
                    config: e,
                    context: t
                }
            })
    };
}
function createSmithyApiNoAuthHttpAuthOption(e) {
    return {
        schemeId: "smithy.api#noAuth"
    };
}
let defaultSSOHttpAuthSchemeProvider = (e)=>{
    let t = [];
    switch(e.operation){
        case "GetRoleCredentials":
        case "ListAccountRoles":
        case "ListAccounts":
        case "Logout":
            t.push(createSmithyApiNoAuthHttpAuthOption(e));
            break;
        default:
            t.push(createAwsAuthSigv4HttpAuthOption(e));
    }
    return t;
}, eH = "required", eF = "argv", eU = "isSet", eq = "booleanEquals", eT = "error", eN = "endpoint", eM = "tree", ej = "PartitionResult", ez = "getAttr", eK = {
    [eH]: !1,
    type: "string"
}, eG = {
    [eH]: !0,
    default: !1,
    type: "boolean"
}, e$ = {
    ref: "Endpoint"
}, eL = {
    fn: eq,
    [eF]: [
        {
            ref: "UseFIPS"
        },
        !0
    ]
}, eB = {
    fn: eq,
    [eF]: [
        {
            ref: "UseDualStack"
        },
        !0
    ]
}, eV = {}, eW = {
    fn: ez,
    [eF]: [
        {
            ref: ej
        },
        "supportsFIPS"
    ]
}, eQ = {
    ref: ej
}, eJ = {
    fn: eq,
    [eF]: [
        !0,
        {
            fn: ez,
            [eF]: [
                eQ,
                "supportsDualStack"
            ]
        }
    ]
}, eX = [
    eL
], eY = [
    eB
], eZ = [
    {
        ref: "Region"
    }
], e0 = {
    version: "1.0",
    parameters: {
        Region: eK,
        UseDualStack: eG,
        UseFIPS: eG,
        Endpoint: eK
    },
    rules: [
        {
            conditions: [
                {
                    fn: eU,
                    [eF]: [
                        e$
                    ]
                }
            ],
            rules: [
                {
                    conditions: eX,
                    error: "Invalid Configuration: FIPS and custom endpoint are not supported",
                    type: eT
                },
                {
                    conditions: eY,
                    error: "Invalid Configuration: Dualstack and custom endpoint are not supported",
                    type: eT
                },
                {
                    endpoint: {
                        url: e$,
                        properties: eV,
                        headers: eV
                    },
                    type: eN
                }
            ],
            type: eM
        },
        {
            conditions: [
                {
                    fn: eU,
                    [eF]: eZ
                }
            ],
            rules: [
                {
                    conditions: [
                        {
                            fn: "aws.partition",
                            [eF]: eZ,
                            assign: ej
                        }
                    ],
                    rules: [
                        {
                            conditions: [
                                eL,
                                eB
                            ],
                            rules: [
                                {
                                    conditions: [
                                        {
                                            fn: eq,
                                            [eF]: [
                                                !0,
                                                eW
                                            ]
                                        },
                                        eJ
                                    ],
                                    rules: [
                                        {
                                            endpoint: {
                                                url: "https://portal.sso-fips.{Region}.{PartitionResult#dualStackDnsSuffix}",
                                                properties: eV,
                                                headers: eV
                                            },
                                            type: eN
                                        }
                                    ],
                                    type: eM
                                },
                                {
                                    error: "FIPS and DualStack are enabled, but this partition does not support one or both",
                                    type: eT
                                }
                            ],
                            type: eM
                        },
                        {
                            conditions: eX,
                            rules: [
                                {
                                    conditions: [
                                        {
                                            fn: eq,
                                            [eF]: [
                                                eW,
                                                !0
                                            ]
                                        }
                                    ],
                                    rules: [
                                        {
                                            conditions: [
                                                {
                                                    fn: "stringEquals",
                                                    [eF]: [
                                                        {
                                                            fn: ez,
                                                            [eF]: [
                                                                eQ,
                                                                "name"
                                                            ]
                                                        },
                                                        "aws-us-gov"
                                                    ]
                                                }
                                            ],
                                            endpoint: {
                                                url: "https://portal.sso.{Region}.amazonaws.com",
                                                properties: eV,
                                                headers: eV
                                            },
                                            type: eN
                                        },
                                        {
                                            endpoint: {
                                                url: "https://portal.sso-fips.{Region}.{PartitionResult#dnsSuffix}",
                                                properties: eV,
                                                headers: eV
                                            },
                                            type: eN
                                        }
                                    ],
                                    type: eM
                                },
                                {
                                    error: "FIPS is enabled but this partition does not support FIPS",
                                    type: eT
                                }
                            ],
                            type: eM
                        },
                        {
                            conditions: eY,
                            rules: [
                                {
                                    conditions: [
                                        eJ
                                    ],
                                    rules: [
                                        {
                                            endpoint: {
                                                url: "https://portal.sso.{Region}.{PartitionResult#dualStackDnsSuffix}",
                                                properties: eV,
                                                headers: eV
                                            },
                                            type: eN
                                        }
                                    ],
                                    type: eM
                                },
                                {
                                    error: "DualStack is enabled but this partition does not support DualStack",
                                    type: eT
                                }
                            ],
                            type: eM
                        },
                        {
                            endpoint: {
                                url: "https://portal.sso.{Region}.{PartitionResult#dnsSuffix}",
                                properties: eV,
                                headers: eV
                            },
                            type: eN
                        }
                    ],
                    type: eM
                }
            ],
            type: eM
        },
        {
            error: "Invalid Configuration: Missing Region",
            type: eT
        }
    ]
}, e4 = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["EndpointCache"]({
    size: 50,
    params: [
        "Endpoint",
        "Region",
        "UseDualStack",
        "UseFIPS"
    ]
}), defaultEndpointResolver = (e, t = {})=>e4.get(e, ()=>(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["resolveEndpoint"])(e0, {
            endpointParams: e,
            logger: t.logger
        }));
__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["customEndpointFunctions"].aws = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["awsEndpointFunctions"];
class e1 extends __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["Client"] {
    config;
    constructor(...[s]){
        var u, d, m, P;
        let v, D, H, T, j, ea, ec, ep, eu = (u = s || {}, (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["emitWarningIfUnsupportedVersion_emitWarningIfUnsupportedVersion"])(process.version), v = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["resolveDefaultsModeConfig"])(u), D = ()=>v().then(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["loadConfigsForDefaultMode"]), H = {
            apiVersion: "2019-06-10",
            base64Decoder: u?.base64Decoder ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["fromBase64"],
            base64Encoder: u?.base64Encoder ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["toBase64"],
            disableHostPrefix: u?.disableHostPrefix ?? !1,
            endpointProvider: u?.endpointProvider ?? defaultEndpointResolver,
            extensions: u?.extensions ?? [],
            httpAuthSchemeProvider: u?.httpAuthSchemeProvider ?? defaultSSOHttpAuthSchemeProvider,
            httpAuthSchemes: u?.httpAuthSchemes ?? [
                {
                    schemeId: "aws.auth#sigv4",
                    identityProvider: (e)=>e.getIdentityProvider("aws.auth#sigv4"),
                    signer: new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["AwsSdkSigV4Signer"]
                },
                {
                    schemeId: "smithy.api#noAuth",
                    identityProvider: (e)=>e.getIdentityProvider("smithy.api#noAuth") || (async ()=>({})),
                    signer: new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$489$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NoAuthSigner"]
                }
            ],
            logger: u?.logger ?? new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NoOpLogger"],
            protocol: u?.protocol ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$1$7e$300$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__["AwsRestJsonProtocol"],
            protocolSettings: u?.protocolSettings ?? {
                defaultNamespace: "com.amazonaws.sso",
                version: "2019-06-10",
                serviceTarget: "SWBPortalService"
            },
            serviceId: u?.serviceId ?? "SSO",
            urlParser: u?.urlParser ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["dist_es_parseUrl"],
            utf8Decoder: u?.utf8Decoder ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["fromUtf8_fromUtf8"],
            utf8Encoder: u?.utf8Encoder ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["dist_es_toUtf8_toUtf8"]
        }, (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["emitWarningIfUnsupportedVersion"])(process.version), T = {
            profile: u?.profile,
            logger: H.logger
        }, {
            ...H,
            ...u,
            runtime: "node",
            defaultsMode: v,
            authSchemePreference: u?.authSchemePreference ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["loadConfig"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NODE_AUTH_SCHEME_PREFERENCE_OPTIONS"], T),
            bodyLengthChecker: u?.bodyLengthChecker ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["calculateBodyLength"],
            defaultUserAgentProvider: u?.defaultUserAgentProvider ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["createDefaultUserAgentProvider"])({
                serviceId: H.serviceId,
                clientVersion: "3.964.0"
            }),
            maxAttempts: u?.maxAttempts ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["loadConfig"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NODE_MAX_ATTEMPT_CONFIG_OPTIONS"], u),
            region: u?.region ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["loadConfig"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NODE_REGION_CONFIG_OPTIONS"], {
                ...__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NODE_REGION_CONFIG_FILE_OPTIONS"],
                ...T
            }),
            requestHandler: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NodeHttpHandler"].create(u?.requestHandler ?? D),
            retryMode: u?.retryMode ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["loadConfig"])({
                ...__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NODE_RETRY_MODE_CONFIG_OPTIONS"],
                default: async ()=>(await D()).retryMode || __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["DEFAULT_RETRY_MODE"]
            }, u),
            sha256: u?.sha256 ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["Hash"].bind(null, "sha256"),
            streamCollector: u?.streamCollector ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["streamCollector"],
            useDualstackEndpoint: u?.useDualstackEndpoint ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["loadConfig"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NODE_USE_DUALSTACK_ENDPOINT_CONFIG_OPTIONS"], T),
            useFipsEndpoint: u?.useFipsEndpoint ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["loadConfig"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NODE_USE_FIPS_ENDPOINT_CONFIG_OPTIONS"], T),
            userAgentAppId: u?.userAgentAppId ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["loadConfig"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["NODE_APP_ID_CONFIG_OPTIONS"], T)
        });
        super(eu), this.initConfig = eu;
        let ed = (m = Object.assign((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["resolveAwsSdkSigV4Config"])(d = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["resolveEndpointConfig"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["resolveHostHeaderConfig"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["resolveRegionConfig"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["resolveRetryConfig"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["resolveUserAgentConfig"])(Object.assign(eu, {
            useDualstackEndpoint: eu.useDualstackEndpoint ?? !1,
            useFipsEndpoint: eu.useFipsEndpoint ?? !1,
            defaultSigningName: "awsssoportal"
        }))))))), {
            authSchemePreference: (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["normalizeProvider"])(d.authSchemePreference ?? [])
        }), P = s?.extensions || [], ep = Object.assign((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getAwsRegionExtensionConfiguration"])(m), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDefaultExtensionConfiguration"])(m), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getHttpHandlerExtensionConfiguration"])(m), (j = m.httpAuthSchemes, ea = m.httpAuthSchemeProvider, ec = m.credentials, {
            setHttpAuthScheme (e) {
                let t = j.findIndex((t)=>t.schemeId === e.schemeId);
                -1 === t ? j.push(e) : j.splice(t, 1, e);
            },
            httpAuthSchemes: ()=>j,
            setHttpAuthSchemeProvider (e) {
                ea = e;
            },
            httpAuthSchemeProvider: ()=>ea,
            setCredentials (e) {
                ec = e;
            },
            credentials: ()=>ec
        })), P.forEach((e)=>e.configure(ep)), Object.assign(m, (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["resolveAwsRegionExtensionConfiguration"])(ep), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["resolveDefaultRuntimeConfig"])(ep), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["resolveHttpHandlerRuntimeConfig"])(ep), {
            httpAuthSchemes: ep.httpAuthSchemes(),
            httpAuthSchemeProvider: ep.httpAuthSchemeProvider(),
            credentials: ep.credentials()
        }));
        this.config = ed, this.middlewareStack.use((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getSchemaSerdePlugin"])(this.config)), this.middlewareStack.use((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getUserAgentPlugin"])(this.config)), this.middlewareStack.use((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getRetryPlugin"])(this.config)), this.middlewareStack.use((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getContentLengthPlugin"])(this.config)), this.middlewareStack.use((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getHostHeaderPlugin"])(this.config)), this.middlewareStack.use((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getLoggerPlugin"])(this.config)), this.middlewareStack.use((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getRecursionDetectionPlugin"])(this.config)), this.middlewareStack.use((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getHttpAuthSchemeEndpointRuleSetPlugin"])(this.config, {
            httpAuthSchemeParametersProvider: defaultSSOHttpAuthSchemeParametersProvider,
            identityProviderConfigProvider: async (e)=>new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["DefaultIdentityProviderConfig"]({
                    "aws.auth#sigv4": e.credentials
                })
        })), this.middlewareStack.use((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$coze$2d$coding$2d$dev$2d$sdk$40$0$2e$7$2e$24_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$coze$2d$coding$2d$dev$2d$sdk$2f$dist$2f$esm$2f$131$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getHttpSigningPlugin"])(this.config));
    }
    destroy() {
        super.destroy();
    }
}
;
__turbopack_async_result__();
} catch(e) { __turbopack_async_result__(e); } }, false);}),
];

//# sourceMappingURL=af55e_coze-coding-dev-sdk_dist_esm_b8312dd7._.js.map