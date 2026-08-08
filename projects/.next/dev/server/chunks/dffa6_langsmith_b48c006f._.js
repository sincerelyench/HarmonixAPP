module.exports = [
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/max.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
const __TURBOPACK__default__export__ = "ffffffff-ffff-ffff-ffff-ffffffffffff";
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/nil.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
const __TURBOPACK__default__export__ = "00000000-0000-0000-0000-000000000000";
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/regex.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
const __TURBOPACK__default__export__ = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/i;
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/validate.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$regex$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/regex.js [app-route] (ecmascript)");
;
function validate(uuid) {
    return typeof uuid === "string" && __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$regex$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"].test(uuid);
}
const __TURBOPACK__default__export__ = validate;
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/parse.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$validate$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/validate.js [app-route] (ecmascript)");
;
function parse(uuid) {
    if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$validate$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"])(uuid)) {
        throw TypeError("Invalid UUID");
    }
    let v;
    return Uint8Array.of((v = parseInt(uuid.slice(0, 8), 16)) >>> 24, v >>> 16 & 0xff, v >>> 8 & 0xff, v & 0xff, // Parse ........-####-....-....-............
    (v = parseInt(uuid.slice(9, 13), 16)) >>> 8, v & 0xff, // Parse ........-....-####-....-............
    (v = parseInt(uuid.slice(14, 18), 16)) >>> 8, v & 0xff, // Parse ........-....-....-####-............
    (v = parseInt(uuid.slice(19, 23), 16)) >>> 8, v & 0xff, // Parse ........-....-....-....-############
    // (Use "/" to avoid 32-bit truncation when bit-shifting high-order bytes)
    (v = parseInt(uuid.slice(24, 36), 16)) / 0x10000000000 & 0xff, v / 0x100000000 & 0xff, v >>> 24 & 0xff, v >>> 16 & 0xff, v >>> 8 & 0xff, v & 0xff);
}
const __TURBOPACK__default__export__ = parse;
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/stringify.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__,
    "unsafeStringify",
    ()=>unsafeStringify
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$validate$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/validate.js [app-route] (ecmascript)");
;
/**
 * Convert array of 16 byte values to UUID string format of the form:
 * XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX
 */ const byteToHex = [];
for(let i = 0; i < 256; ++i){
    byteToHex.push((i + 0x100).toString(16).slice(1));
}
function unsafeStringify(arr, offset = 0) {
    // Note: Be careful editing this code!  It's been tuned for performance
    // and works in ways you may not expect. See https://github.com/uuidjs/uuid/pull/434
    //
    // Note to future-self: No, you can't remove the `toLowerCase()` call.
    // REF: https://github.com/uuidjs/uuid/pull/677#issuecomment-1757351351
    return (byteToHex[arr[offset + 0]] + byteToHex[arr[offset + 1]] + byteToHex[arr[offset + 2]] + byteToHex[arr[offset + 3]] + "-" + byteToHex[arr[offset + 4]] + byteToHex[arr[offset + 5]] + "-" + byteToHex[arr[offset + 6]] + byteToHex[arr[offset + 7]] + "-" + byteToHex[arr[offset + 8]] + byteToHex[arr[offset + 9]] + "-" + byteToHex[arr[offset + 10]] + byteToHex[arr[offset + 11]] + byteToHex[arr[offset + 12]] + byteToHex[arr[offset + 13]] + byteToHex[arr[offset + 14]] + byteToHex[arr[offset + 15]]).toLowerCase();
}
function stringify(arr, offset = 0) {
    const uuid = unsafeStringify(arr, offset);
    // Consistency check for valid UUID.  If this throws, it's likely due to one
    // of the following:
    // - One or more input array values don't map to a hex octet (leading to
    // "undefined" in the uuid)
    // - Invalid input values for the RFC `version` or `variant` fields
    if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$validate$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"])(uuid)) {
        throw TypeError("Stringified UUID is invalid");
    }
    return uuid;
}
const __TURBOPACK__default__export__ = stringify;
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/rng.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>rng
]);
// RNG values for use in UUID generation. This *must* use a high-quality source
// of entropy, such as `crypto.getRandomValues()`.  And we reuse an array for
// performance.
const rnds8 = new Uint8Array(16);
function rng() {
    return crypto.getRandomValues(rnds8);
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v4.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$rng$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/rng.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$stringify$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/stringify.js [app-route] (ecmascript)");
;
;
function v4(options, buf, offset) {
    if (!buf && !options && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    // Putting tail-code that could just go inline here in a separate function to
    // enable compiler optimizations that dramatically improve performance.
    //
    // REF: https://github.com/uuidjs/uuid/issues/892
    return _v4(options, buf, offset);
}
function _v4(options, buf, offset) {
    options = options || {};
    const rnds = options.random ?? options.rng?.() ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$rng$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"])();
    if (rnds.length < 16) {
        throw new Error("Random bytes length must be >= 16");
    }
    // Per 4.4, set bits for version and `clock_seq_hi_and_reserved`
    rnds[6] = rnds[6] & 0x0f | 0x40;
    rnds[8] = rnds[8] & 0x3f | 0x80;
    // Copy bytes to buffer, if provided
    if (buf) {
        offset = offset || 0;
        if (offset < 0 || offset + 16 > buf.length) {
            throw new RangeError(`UUID byte range ${offset}:${offset + 15} is out of buffer bounds`);
        }
        for(let i = 0; i < 16; ++i){
            buf[offset + i] = rnds[i];
        }
        return buf;
    }
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$stringify$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["unsafeStringify"])(rnds);
}
const __TURBOPACK__default__export__ = v4;
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/sha1.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
// Adapted from Chris Veness' SHA1 code at
// http://www.movable-type.co.uk/scripts/sha1.html
function f(s, x, y, z) {
    switch(s){
        case 0:
            return x & y ^ ~x & z;
        case 1:
            return x ^ y ^ z;
        case 2:
            return x & y ^ x & z ^ y & z;
        case 3:
            return x ^ y ^ z;
    }
}
function ROTL(x, n) {
    return x << n | x >>> 32 - n;
}
function sha1(bytes) {
    const K = [
        0x5a827999,
        0x6ed9eba1,
        0x8f1bbcdc,
        0xca62c1d6
    ];
    const H = [
        0x67452301,
        0xefcdab89,
        0x98badcfe,
        0x10325476,
        0xc3d2e1f0
    ];
    const newBytes = new Uint8Array(bytes.length + 1);
    newBytes.set(bytes);
    newBytes[bytes.length] = 0x80;
    bytes = newBytes;
    const l = bytes.length / 4 + 2;
    const N = Math.ceil(l / 16);
    const M = new Array(N);
    for(let i = 0; i < N; ++i){
        const arr = new Uint32Array(16);
        for(let j = 0; j < 16; ++j){
            arr[j] = bytes[i * 64 + j * 4] << 24 | bytes[i * 64 + j * 4 + 1] << 16 | bytes[i * 64 + j * 4 + 2] << 8 | bytes[i * 64 + j * 4 + 3];
        }
        M[i] = arr;
    }
    M[N - 1][14] = (bytes.length - 1) * 8 / 2 ** 32;
    M[N - 1][14] = Math.floor(M[N - 1][14]);
    M[N - 1][15] = (bytes.length - 1) * 8 & 0xffffffff;
    for(let i = 0; i < N; ++i){
        const W = new Uint32Array(80);
        for(let t = 0; t < 16; ++t){
            W[t] = M[i][t];
        }
        for(let t = 16; t < 80; ++t){
            W[t] = ROTL(W[t - 3] ^ W[t - 8] ^ W[t - 14] ^ W[t - 16], 1);
        }
        let a = H[0];
        let b = H[1];
        let c = H[2];
        let d = H[3];
        let e = H[4];
        for(let t = 0; t < 80; ++t){
            const s = Math.floor(t / 20);
            const T = ROTL(a, 5) + f(s, b, c, d) + e + K[s] + W[t] >>> 0;
            e = d;
            d = c;
            c = ROTL(b, 30) >>> 0;
            b = a;
            a = T;
        }
        H[0] = H[0] + a >>> 0;
        H[1] = H[1] + b >>> 0;
        H[2] = H[2] + c >>> 0;
        H[3] = H[3] + d >>> 0;
        H[4] = H[4] + e >>> 0;
    }
    // Note: Uint8Array.of() does `& 0xff` for each value
    return Uint8Array.of(H[0] >> 24, H[0] >> 16, H[0] >> 8, H[0], H[1] >> 24, H[1] >> 16, H[1] >> 8, H[1], H[2] >> 24, H[2] >> 16, H[2] >> 8, H[2], H[3] >> 24, H[3] >> 16, H[3] >> 8, H[3], H[4] >> 24, H[4] >> 16, H[4] >> 8, H[4]);
}
const __TURBOPACK__default__export__ = sha1;
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v35.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "DNS",
    ()=>DNS,
    "URL",
    ()=>URL,
    "default",
    ()=>v35,
    "stringToBytes",
    ()=>stringToBytes
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$parse$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/parse.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$stringify$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/stringify.js [app-route] (ecmascript)");
;
;
function stringToBytes(str) {
    // TODO: Use TextEncoder (see https://stackoverflow.com/a/48762658/109538)
    str = unescape(encodeURIComponent(str));
    const bytes = new Uint8Array(str.length);
    for(let i = 0; i < str.length; ++i){
        bytes[i] = str.charCodeAt(i);
    }
    return bytes;
}
const DNS = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";
const URL = "6ba7b811-9dad-11d1-80b4-00c04fd430c8";
function v35(version, hash, value, namespace, buf, offset) {
    const valueBytes = typeof value === "string" ? stringToBytes(value) : value;
    const namespaceBytes = typeof namespace === "string" ? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$parse$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"])(namespace) : namespace;
    if (typeof namespace === "string") {
        namespace = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$parse$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"])(namespace);
    }
    if (namespace?.length !== 16) {
        throw TypeError("Namespace must be array-like (16 iterable integer values, 0-255)");
    }
    // Compute hash of namespace and value, Per 4.3
    // Future: Use spread syntax when supported on all platforms, e.g. `bytes =
    // hashfunc([...namespace, ... value])`
    let bytes = new Uint8Array(16 + valueBytes.length);
    bytes.set(namespaceBytes);
    bytes.set(valueBytes, namespaceBytes.length);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    bytes = hash(bytes);
    bytes[6] = bytes[6] & 0x0f | version;
    bytes[8] = bytes[8] & 0x3f | 0x80;
    if (buf) {
        offset ??= 0;
        if (offset < 0 || offset + 16 > buf.length) {
            throw new RangeError(`UUID byte range ${offset}:${offset + 15} is out of buffer bounds`);
        }
        for(let i = 0; i < 16; ++i){
            buf[offset + i] = bytes[i];
        }
        return buf;
    }
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$stringify$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["unsafeStringify"])(bytes);
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v5.js [app-route] (ecmascript) <locals>", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$sha1$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/sha1.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v35$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v35.js [app-route] (ecmascript)");
;
;
;
function v5(value, namespace, buf, offset) {
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v35$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"])(0x50, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$sha1$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"], value, namespace, buf, offset);
}
v5.DNS = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v35$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["DNS"];
v5.URL = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v35$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["URL"];
const __TURBOPACK__default__export__ = v5;
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v7.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__,
    "updateV7State",
    ()=>updateV7State
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$rng$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/rng.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$stringify$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/stringify.js [app-route] (ecmascript)");
;
;
const _state = {};
function v7(options, buf, offset) {
    let bytes;
    if (options) {
        // With options: Make UUID independent of internal state
        bytes = v7Bytes(options.random ?? options.rng?.() ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$rng$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"])(), options.msecs, options.seq, buf, offset);
    } else {
        // No options: Use internal state
        const now = Date.now();
        const rnds = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$rng$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"])();
        updateV7State(_state, now, rnds);
        bytes = v7Bytes(rnds, _state.msecs, _state.seq, buf, offset);
    }
    return buf ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$stringify$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["unsafeStringify"])(bytes);
}
function updateV7State(state, now, rnds) {
    state.msecs ??= -Infinity;
    state.seq ??= 0;
    if (now > state.msecs) {
        // Time has moved on! Pick a new random sequence number
        state.seq = rnds[6] << 23 | rnds[7] << 16 | rnds[8] << 8 | rnds[9];
        state.msecs = now;
    } else {
        // Bump sequence counter w/ 32-bit rollover
        state.seq = state.seq + 1 | 0;
        // In case of rollover, bump timestamp to preserve monotonicity. This is
        // allowed by the RFC and should self-correct as the system clock catches
        // up. See https://www.rfc-editor.org/rfc/rfc9562.html#section-6.2-9.4
        if (state.seq === 0) {
            state.msecs++;
        }
    }
    return state;
}
function v7Bytes(rnds, msecs, seq, buf, offset = 0) {
    if (rnds.length < 16) {
        throw new Error("Random bytes length must be >= 16");
    }
    if (!buf) {
        buf = new Uint8Array(16);
        offset = 0;
    } else {
        if (offset < 0 || offset + 16 > buf.length) {
            throw new RangeError(`UUID byte range ${offset}:${offset + 15} is out of buffer bounds`);
        }
    }
    // Defaults
    msecs ??= Date.now();
    seq ??= rnds[6] * 0x7f << 24 | rnds[7] << 16 | rnds[8] << 8 | rnds[9];
    // byte 0-5: timestamp (48 bits)
    buf[offset++] = msecs / 0x10000000000 & 0xff;
    buf[offset++] = msecs / 0x100000000 & 0xff;
    buf[offset++] = msecs / 0x1000000 & 0xff;
    buf[offset++] = msecs / 0x10000 & 0xff;
    buf[offset++] = msecs / 0x100 & 0xff;
    buf[offset++] = msecs & 0xff;
    // byte 6: `version` (4 bits) | sequence bits 28-31 (4 bits)
    buf[offset++] = 0x70 | seq >>> 28 & 0x0f;
    // byte 7: sequence bits 20-27 (8 bits)
    buf[offset++] = seq >>> 20 & 0xff;
    // byte 8: `variant` (2 bits) | sequence bits 14-19 (6 bits)
    buf[offset++] = 0x80 | seq >>> 14 & 0x3f;
    // byte 9: sequence bits 6-13 (8 bits)
    buf[offset++] = seq >>> 6 & 0xff;
    // byte 10: sequence bits 0-5 (6 bits) | random (2 bits)
    buf[offset++] = seq << 2 & 0xff | rnds[10] & 0x03;
    // bytes 11-15: random (40 bits)
    buf[offset++] = rnds[11];
    buf[offset++] = rnds[12];
    buf[offset++] = rnds[13];
    buf[offset++] = rnds[14];
    buf[offset++] = rnds[15];
    return buf;
}
const __TURBOPACK__default__export__ = v7;
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/version.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>__TURBOPACK__default__export__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$validate$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/validate.js [app-route] (ecmascript)");
;
function version(uuid) {
    if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$validate$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"])(uuid)) {
        throw TypeError("Invalid UUID");
    }
    return parseInt(uuid.slice(14, 15), 16);
}
const __TURBOPACK__default__export__ = version;
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/index.js [app-route] (ecmascript) <locals>", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$max$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/max.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$nil$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/nil.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$parse$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/parse.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$stringify$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/stringify.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v4$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v4.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v5$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v5.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v7$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v7.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$validate$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/validate.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$version$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/version.js [app-route] (ecmascript)");
;
;
;
;
;
;
;
;
;
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v4.js [app-route] (ecmascript) <export default as v4>", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "v4",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v4$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"]
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v4$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v4.js [app-route] (ecmascript)");
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v7.js [app-route] (ecmascript) <export default as v7>", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "v7",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v7$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"]
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v7$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v7.js [app-route] (ecmascript)");
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/experimental/otel/constants.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

// OpenTelemetry GenAI semantic convention attribute names
__turbopack_context__.s([
    "AI_SDK_LLM_OPERATIONS",
    ()=>AI_SDK_LLM_OPERATIONS,
    "AI_SDK_TOOL_OPERATIONS",
    ()=>AI_SDK_TOOL_OPERATIONS,
    "GENAI_COMPLETION",
    ()=>GENAI_COMPLETION,
    "GENAI_PROMPT",
    ()=>GENAI_PROMPT,
    "GEN_AI_ASSISTANT_MESSAGE",
    ()=>GEN_AI_ASSISTANT_MESSAGE,
    "GEN_AI_CHOICE",
    ()=>GEN_AI_CHOICE,
    "GEN_AI_OPERATION_NAME",
    ()=>GEN_AI_OPERATION_NAME,
    "GEN_AI_REQUEST_EXTRA_BODY",
    ()=>GEN_AI_REQUEST_EXTRA_BODY,
    "GEN_AI_REQUEST_EXTRA_QUERY",
    ()=>GEN_AI_REQUEST_EXTRA_QUERY,
    "GEN_AI_REQUEST_FREQUENCY_PENALTY",
    ()=>GEN_AI_REQUEST_FREQUENCY_PENALTY,
    "GEN_AI_REQUEST_MAX_TOKENS",
    ()=>GEN_AI_REQUEST_MAX_TOKENS,
    "GEN_AI_REQUEST_MODEL",
    ()=>GEN_AI_REQUEST_MODEL,
    "GEN_AI_REQUEST_PRESENCE_PENALTY",
    ()=>GEN_AI_REQUEST_PRESENCE_PENALTY,
    "GEN_AI_REQUEST_TEMPERATURE",
    ()=>GEN_AI_REQUEST_TEMPERATURE,
    "GEN_AI_REQUEST_TOP_P",
    ()=>GEN_AI_REQUEST_TOP_P,
    "GEN_AI_RESPONSE_FINISH_REASONS",
    ()=>GEN_AI_RESPONSE_FINISH_REASONS,
    "GEN_AI_RESPONSE_ID",
    ()=>GEN_AI_RESPONSE_ID,
    "GEN_AI_RESPONSE_MODEL",
    ()=>GEN_AI_RESPONSE_MODEL,
    "GEN_AI_RESPONSE_SERVICE_TIER",
    ()=>GEN_AI_RESPONSE_SERVICE_TIER,
    "GEN_AI_RESPONSE_SYSTEM_FINGERPRINT",
    ()=>GEN_AI_RESPONSE_SYSTEM_FINGERPRINT,
    "GEN_AI_SERIALIZED_DOC",
    ()=>GEN_AI_SERIALIZED_DOC,
    "GEN_AI_SERIALIZED_NAME",
    ()=>GEN_AI_SERIALIZED_NAME,
    "GEN_AI_SERIALIZED_SIGNATURE",
    ()=>GEN_AI_SERIALIZED_SIGNATURE,
    "GEN_AI_SYSTEM",
    ()=>GEN_AI_SYSTEM,
    "GEN_AI_SYSTEM_MESSAGE",
    ()=>GEN_AI_SYSTEM_MESSAGE,
    "GEN_AI_USAGE_INPUT_TOKENS",
    ()=>GEN_AI_USAGE_INPUT_TOKENS,
    "GEN_AI_USAGE_INPUT_TOKEN_DETAILS",
    ()=>GEN_AI_USAGE_INPUT_TOKEN_DETAILS,
    "GEN_AI_USAGE_OUTPUT_TOKENS",
    ()=>GEN_AI_USAGE_OUTPUT_TOKENS,
    "GEN_AI_USAGE_OUTPUT_TOKEN_DETAILS",
    ()=>GEN_AI_USAGE_OUTPUT_TOKEN_DETAILS,
    "GEN_AI_USAGE_TOTAL_TOKENS",
    ()=>GEN_AI_USAGE_TOTAL_TOKENS,
    "GEN_AI_USER_MESSAGE",
    ()=>GEN_AI_USER_MESSAGE,
    "LANGSMITH_DOTTED_ORDER",
    ()=>LANGSMITH_DOTTED_ORDER,
    "LANGSMITH_IS_ROOT",
    ()=>LANGSMITH_IS_ROOT,
    "LANGSMITH_METADATA",
    ()=>LANGSMITH_METADATA,
    "LANGSMITH_NAME",
    ()=>LANGSMITH_NAME,
    "LANGSMITH_PARENT_RUN_ID",
    ()=>LANGSMITH_PARENT_RUN_ID,
    "LANGSMITH_REFERENCE_EXAMPLE_ID",
    ()=>LANGSMITH_REFERENCE_EXAMPLE_ID,
    "LANGSMITH_REQUEST_HEADERS",
    ()=>LANGSMITH_REQUEST_HEADERS,
    "LANGSMITH_REQUEST_STREAMING",
    ()=>LANGSMITH_REQUEST_STREAMING,
    "LANGSMITH_RUNTIME",
    ()=>LANGSMITH_RUNTIME,
    "LANGSMITH_RUN_ID",
    ()=>LANGSMITH_RUN_ID,
    "LANGSMITH_RUN_TYPE",
    ()=>LANGSMITH_RUN_TYPE,
    "LANGSMITH_SESSION_ID",
    ()=>LANGSMITH_SESSION_ID,
    "LANGSMITH_SESSION_NAME",
    ()=>LANGSMITH_SESSION_NAME,
    "LANGSMITH_TAGS",
    ()=>LANGSMITH_TAGS,
    "LANGSMITH_TRACEABLE",
    ()=>LANGSMITH_TRACEABLE,
    "LANGSMITH_TRACEABLE_PARENT_OTEL_SPAN_ID",
    ()=>LANGSMITH_TRACEABLE_PARENT_OTEL_SPAN_ID,
    "LANGSMITH_TRACE_ID",
    ()=>LANGSMITH_TRACE_ID,
    "LANGSMITH_USAGE_METADATA",
    ()=>LANGSMITH_USAGE_METADATA
]);
const GEN_AI_OPERATION_NAME = "gen_ai.operation.name";
const GEN_AI_SYSTEM = "gen_ai.system";
const GEN_AI_REQUEST_MODEL = "gen_ai.request.model";
const GEN_AI_RESPONSE_MODEL = "gen_ai.response.model";
const GEN_AI_USAGE_INPUT_TOKENS = "gen_ai.usage.input_tokens";
const GEN_AI_USAGE_OUTPUT_TOKENS = "gen_ai.usage.output_tokens";
const GEN_AI_USAGE_TOTAL_TOKENS = "gen_ai.usage.total_tokens";
const GEN_AI_REQUEST_MAX_TOKENS = "gen_ai.request.max_tokens";
const GEN_AI_REQUEST_TEMPERATURE = "gen_ai.request.temperature";
const GEN_AI_REQUEST_TOP_P = "gen_ai.request.top_p";
const GEN_AI_REQUEST_FREQUENCY_PENALTY = "gen_ai.request.frequency_penalty";
const GEN_AI_REQUEST_PRESENCE_PENALTY = "gen_ai.request.presence_penalty";
const GEN_AI_RESPONSE_FINISH_REASONS = "gen_ai.response.finish_reasons";
const GENAI_PROMPT = "gen_ai.prompt";
const GENAI_COMPLETION = "gen_ai.completion";
const GEN_AI_REQUEST_EXTRA_QUERY = "gen_ai.request.extra_query";
const GEN_AI_REQUEST_EXTRA_BODY = "gen_ai.request.extra_body";
const GEN_AI_SERIALIZED_NAME = "gen_ai.serialized.name";
const GEN_AI_SERIALIZED_SIGNATURE = "gen_ai.serialized.signature";
const GEN_AI_SERIALIZED_DOC = "gen_ai.serialized.doc";
const GEN_AI_RESPONSE_ID = "gen_ai.response.id";
const GEN_AI_RESPONSE_SERVICE_TIER = "gen_ai.response.service_tier";
const GEN_AI_RESPONSE_SYSTEM_FINGERPRINT = "gen_ai.response.system_fingerprint";
const GEN_AI_USAGE_INPUT_TOKEN_DETAILS = "gen_ai.usage.input_token_details";
const GEN_AI_USAGE_OUTPUT_TOKEN_DETAILS = "gen_ai.usage.output_token_details";
const LANGSMITH_SESSION_ID = "langsmith.trace.session_id";
const LANGSMITH_SESSION_NAME = "langsmith.trace.session_name";
const LANGSMITH_RUN_TYPE = "langsmith.span.kind";
const LANGSMITH_NAME = "langsmith.trace.name";
const LANGSMITH_METADATA = "langsmith.metadata";
const LANGSMITH_TAGS = "langsmith.span.tags";
const LANGSMITH_RUNTIME = "langsmith.span.runtime";
const LANGSMITH_REQUEST_STREAMING = "langsmith.request.streaming";
const LANGSMITH_REQUEST_HEADERS = "langsmith.request.headers";
const LANGSMITH_RUN_ID = "langsmith.span.id";
const LANGSMITH_TRACE_ID = "langsmith.trace.id";
const LANGSMITH_DOTTED_ORDER = "langsmith.span.dotted_order";
const LANGSMITH_PARENT_RUN_ID = "langsmith.span.parent_id";
const LANGSMITH_USAGE_METADATA = "langsmith.usage_metadata";
const LANGSMITH_REFERENCE_EXAMPLE_ID = "langsmith.reference_example_id";
const LANGSMITH_TRACEABLE = "langsmith.traceable";
const LANGSMITH_IS_ROOT = "langsmith.is_root";
const LANGSMITH_TRACEABLE_PARENT_OTEL_SPAN_ID = "langsmith.traceable_parent_otel_span_id";
const GEN_AI_SYSTEM_MESSAGE = "gen_ai.system.message";
const GEN_AI_USER_MESSAGE = "gen_ai.user.message";
const GEN_AI_ASSISTANT_MESSAGE = "gen_ai.assistant.message";
const GEN_AI_CHOICE = "gen_ai.choice";
const AI_SDK_LLM_OPERATIONS = [
    "ai.generateText.doGenerate",
    "ai.streamText.doStream",
    "ai.generateObject.doGenerate",
    "ai.streamObject.doStream"
];
const AI_SDK_TOOL_OPERATIONS = [
    "ai.toolCall"
];
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/singletons/fetch.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "_getFetchImplementation",
    ()=>_getFetchImplementation,
    "_shouldStreamForGlobalFetchImplementation",
    ()=>_shouldStreamForGlobalFetchImplementation,
    "clearFetchImplementation",
    ()=>clearFetchImplementation,
    "overrideFetchImplementation",
    ()=>overrideFetchImplementation
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/env.js [app-route] (ecmascript)");
;
// Wrap the default fetch call due to issues with illegal invocations
// in some environments:
// https://stackoverflow.com/questions/69876859/why-does-bind-fix-failed-to-execute-fetch-on-window-illegal-invocation-err
// @ts-expect-error Broad typing to support a range of fetch implementations
const DEFAULT_FETCH_IMPLEMENTATION = (...args)=>fetch(...args);
let globalFetchSupportsWebStreaming = undefined;
const LANGSMITH_FETCH_IMPLEMENTATION_KEY = Symbol.for("ls:fetch_implementation");
const overrideFetchImplementation = (fetch1, supportsWebStreaming)=>{
    globalThis[LANGSMITH_FETCH_IMPLEMENTATION_KEY] = fetch1;
    globalFetchSupportsWebStreaming = supportsWebStreaming;
};
const clearFetchImplementation = ()=>{
    delete globalThis[LANGSMITH_FETCH_IMPLEMENTATION_KEY];
    globalFetchSupportsWebStreaming = undefined;
};
const _shouldStreamForGlobalFetchImplementation = ()=>{
    const overriddenFetchImpl = globalThis[LANGSMITH_FETCH_IMPLEMENTATION_KEY];
    if (overriddenFetchImpl === undefined) {
        return true;
    }
    return globalFetchSupportsWebStreaming ?? false;
};
const _getFetchImplementation = (debug)=>{
    return async (...args)=>{
        if (debug || (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("DEBUG") === "true") {
            const [url, options] = args;
            console.log(`→ ${options?.method || "GET"} ${url}`);
        }
        const res = await (globalThis[LANGSMITH_FETCH_IMPLEMENTATION_KEY] ?? DEFAULT_FETCH_IMPLEMENTATION)(...args);
        if (debug || (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("DEBUG") === "true") {
            console.log(`← ${res.status} ${res.statusText} ${res.url}`);
        }
        return res;
    };
};
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/project.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "getDefaultProjectName",
    ()=>getDefaultProjectName
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/env.js [app-route] (ecmascript)");
;
const getDefaultProjectName = ()=>{
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("PROJECT") ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getEnvironmentVariable"])("LANGCHAIN_SESSION") ?? // TODO: Deprecate
    "default";
};
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/warn.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "warnOnce",
    ()=>warnOnce
]);
const warnedMessages = {};
function warnOnce(message) {
    if (!warnedMessages[message]) {
        console.warn(message);
        warnedMessages[message] = true;
    }
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/xxhash/xxhash.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "XXH3_128",
    ()=>XXH3_128,
    "xxh128ToBytes",
    ()=>xxh128ToBytes
]);
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
// Original from: https://github.com/i404788/xxh3-ts
// Vendored for compatibility (remove Buffer use in favor of Uint8Array)
const n = (n)=>BigInt(n);
const PRIME32_1 = n("0x9E3779B1"); // 0b10011110001101110111100110110001
const PRIME32_2 = n("0x85EBCA77"); // 0b10000101111010111100101001110111
const PRIME32_3 = n("0xC2B2AE3D"); // 0b11000010101100101010111000111101
const PRIME64_1 = n("0x9E3779B185EBCA87"); // 0b1001111000110111011110011011000110000101111010111100101010000111
const PRIME64_2 = n("0xC2B2AE3D27D4EB4F"); // 0b1100001010110010101011100011110100100111110101001110101101001111
const PRIME64_3 = n("0x165667B19E3779F9"); // 0b0001011001010110011001111011000110011110001101110111100111111001
const PRIME64_4 = n("0x85EBCA77C2B2AE63"); // 0b1000010111101011110010100111011111000010101100101010111001100011
const PRIME64_5 = n("0x27D4EB2F165667C5"); // 0b0010011111010100111010110010111100010110010101100110011111000101
const PRIME_MX1 = n("0x165667919E3779F9"); // 0b0001011001010110011001111001000110011110001101110111100111111001
const PRIME_MX2 = n("0x9FB21C651E98DF25"); // 0b1001111110110010000111000110010100011110100110001101111100100101
// Convert hex string to Uint8Array
function hexToBytes(hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for(let i = 0; i < hex.length; i += 2){
        bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
    }
    return bytes;
}
const kkey = hexToBytes("b8fe6c3923a44bbe7c01812cf721ad1cded46de9839097db7240a4a4b7b3671fcb79e64eccc0e578825ad07dccff7221b8084674f743248ee03590e6813a264c3c2852bb91c300cb88d0658b1b532ea371644897a20df94e3819ef46a9deacd8a8fa763fe39c343ff9dcbbc7c70b4f1d8a51e04bcdb45931c89f7ec9d9787364eac5ac8334d3ebc3c581a0fffa1363eb170ddd51b7f0da49d316552629d4689e2b16be587d47a1fc8ff8b8d17ad031ce45cb3a8f95160428afd7fbcabb4b407e");
const mask128 = (n(1) << n(128)) - n(1);
const mask64 = (n(1) << n(64)) - n(1);
const mask32 = (n(1) << n(32)) - n(1);
const STRIPE_LEN = 64;
const ACC_NB = STRIPE_LEN / 8;
const _U64 = 8;
const _U32 = 4;
// Create a view into a Uint8Array at an offset
function getView(buf, offset = 0) {
    return new Uint8Array(buf.buffer, buf.byteOffset + offset, buf.length - offset);
}
// Read BigInt from Uint8Array in little-endian
function readBigUInt64LE(buf, offset = 0) {
    const view = new DataView(buf.buffer, buf.byteOffset + offset);
    return view.getBigUint64(0, true);
}
// Read UInt32 from Uint8Array in little-endian
function readUInt32LE(buf, offset = 0) {
    const view = new DataView(buf.buffer, buf.byteOffset + offset);
    return view.getUint32(0, true);
}
// Read UInt8 from Uint8Array
function readUInt8(buf, offset = 0) {
    return buf[offset];
}
const bswap64 = (a)=>{
    return (a & n(0xff)) << n(56) | (a & n(0xff00)) << n(40) | (a & n(0xff0000)) << n(24) | (a & n(0xff000000)) << n(8) | (a & n(0xff00000000)) >> n(8) | (a & n(0xff0000000000)) >> n(24) | (a & n(0xff000000000000)) >> n(40) | (a & n(0xff00000000000000)) >> n(56);
};
const bswap32 = (a)=>{
    a = (a & n(0x0000ffff)) << n(16) | (a & n(0xffff0000)) >> n(16);
    a = (a & n(0x00ff00ff)) << n(8) | (a & n(0xff00ff00)) >> n(8);
    return a;
};
const XXH_mult32to64 = (a, b)=>(a & mask32) * (b & mask32) & mask64;
const assert = (a)=>{
    if (!a) throw new Error("Assert failed");
};
function rotl32(a, b) {
    return (a << b | a >> n(32) - b) & mask32;
}
function XXH3_accumulate_512(acc, data, key) {
    for(let i = 0; i < ACC_NB; i++){
        const data_val = readBigUInt64LE(data, i * 8);
        const data_key = data_val ^ readBigUInt64LE(key, i * 8);
        acc[i ^ 1] += data_val;
        acc[i] += XXH_mult32to64(data_key, data_key >> n(32));
    }
    return acc;
}
function XXH3_accumulate(acc, data, key, nbStripes) {
    for(let n = 0; n < nbStripes; n++){
        XXH3_accumulate_512(acc, getView(data, n * STRIPE_LEN), getView(key, n * 8));
    }
    return acc;
}
function XXH3_scrambleAcc(acc, key) {
    for(let i = 0; i < ACC_NB; i++){
        const key64 = readBigUInt64LE(key, i * 8);
        let acc64 = acc[i];
        acc64 = xorshift64(acc64, n(47));
        acc64 ^= key64;
        acc64 *= PRIME32_1;
        acc[i] = acc64 & mask64;
    }
    return acc;
}
function XXH3_mix2Accs(acc, key) {
    return XXH3_mul128_fold64(acc[0] ^ readBigUInt64LE(key, 0), acc[1] ^ readBigUInt64LE(key, _U64));
}
function XXH3_mergeAccs(acc, key, start) {
    let result64 = start;
    result64 += XXH3_mix2Accs(acc.slice(0), getView(key, 0 * _U32));
    result64 += XXH3_mix2Accs(acc.slice(2), getView(key, 4 * _U32));
    result64 += XXH3_mix2Accs(acc.slice(4), getView(key, 8 * _U32));
    result64 += XXH3_mix2Accs(acc.slice(6), getView(key, 12 * _U32));
    return XXH3_avalanche(result64 & mask64);
}
function XXH3_hashLong(acc, data, secret, f_acc, f_scramble) {
    const nbStripesPerBlock = Math.floor((secret.byteLength - STRIPE_LEN) / 8);
    const block_len = STRIPE_LEN * nbStripesPerBlock;
    const nb_blocks = Math.floor((data.byteLength - 1) / block_len);
    for(let n = 0; n < nb_blocks; n++){
        acc = XXH3_accumulate(acc, getView(data, n * block_len), secret, nbStripesPerBlock);
        acc = f_scramble(acc, getView(secret, secret.byteLength - STRIPE_LEN));
    }
    {
        // Partial block
        const nbStripes = Math.floor((data.byteLength - 1 - block_len * nb_blocks) / STRIPE_LEN);
        acc = XXH3_accumulate(acc, getView(data, nb_blocks * block_len), secret, nbStripes);
        // Last Stripe
        acc = f_acc(acc, getView(data, data.byteLength - STRIPE_LEN), getView(secret, secret.byteLength - STRIPE_LEN - 7));
    }
    return acc;
}
function XXH3_hashLong_128b(data, secret, seed) {
    let acc = new BigUint64Array([
        PRIME32_3,
        PRIME64_1,
        PRIME64_2,
        PRIME64_3,
        PRIME64_4,
        PRIME32_2,
        PRIME64_5,
        PRIME32_1
    ]);
    assert(data.length > 128);
    acc = XXH3_hashLong(acc, data, secret, XXH3_accumulate_512, XXH3_scrambleAcc);
    /* converge into final hash */ assert(acc.length * 8 == 64);
    {
        const low64 = XXH3_mergeAccs(acc, getView(secret, 11), n(data.byteLength) * PRIME64_1 & mask64);
        const high64 = XXH3_mergeAccs(acc, getView(secret, secret.byteLength - STRIPE_LEN - 11), ~(n(data.byteLength) * PRIME64_2) & mask64);
        return high64 << n(64) | low64;
    }
}
function XXH3_mul128_fold64(a, b) {
    const lll = a * b & mask128;
    return lll & mask64 ^ lll >> n(64);
}
function XXH3_mix16B(data, key, seed) {
    return XXH3_mul128_fold64((readBigUInt64LE(data, 0) ^ readBigUInt64LE(key, 0) + seed) & mask64, (readBigUInt64LE(data, 8) ^ readBigUInt64LE(key, 8) - seed) & mask64);
}
function XXH3_mix32B(acc, data1, data2, key, seed) {
    let accl = acc & mask64;
    let acch = acc >> n(64) & mask64;
    accl += XXH3_mix16B(data1, key, seed);
    accl ^= readBigUInt64LE(data2, 0) + readBigUInt64LE(data2, 8);
    accl &= mask64;
    acch += XXH3_mix16B(data2, getView(key, 16), seed);
    acch ^= readBigUInt64LE(data1, 0) + readBigUInt64LE(data1, 8);
    acch &= mask64;
    return acch << n(64) | accl;
}
function XXH3_avalanche(h64) {
    h64 ^= h64 >> n(37);
    h64 *= PRIME_MX1;
    h64 &= mask64;
    h64 ^= h64 >> n(32);
    return h64;
}
function XXH3_avalanche64(h64) {
    h64 ^= h64 >> n(33);
    h64 *= PRIME64_2;
    h64 &= mask64;
    h64 ^= h64 >> n(29);
    h64 *= PRIME64_3;
    h64 &= mask64;
    h64 ^= h64 >> n(32);
    return h64;
}
function XXH3_len_1to3_128b(data, key32, seed) {
    const len = data.byteLength;
    assert(len > 0 && len <= 3);
    const combined = n(readUInt8(data, len - 1)) | n(len << 8) | n(readUInt8(data, 0) << 16) | n(readUInt8(data, len >> 1) << 24);
    const blow = (n(readUInt32LE(key32, 0)) ^ n(readUInt32LE(key32, 4))) + seed;
    const low = (combined ^ blow) & mask64;
    const bhigh = (n(readUInt32LE(key32, 8)) ^ n(readUInt32LE(key32, 12))) - seed;
    const high = (rotl32(bswap32(combined), n(13)) ^ bhigh) & mask64;
    return (XXH3_avalanche64(high) & mask64) << n(64) | XXH3_avalanche64(low);
}
function xorshift64(b, shift) {
    return b ^ b >> shift;
}
function XXH3_len_4to8_128b(data, key32, seed) {
    const len = data.byteLength;
    assert(len >= 4 && len <= 8);
    {
        const l1 = readUInt32LE(data, 0);
        const l2 = readUInt32LE(data, len - 4);
        const l64 = n(l1) | n(l2) << n(32);
        const bitflip = (readBigUInt64LE(key32, 16) ^ readBigUInt64LE(key32, 24)) + seed & mask64;
        const keyed = l64 ^ bitflip;
        let m128 = keyed * (PRIME64_1 + (n(len) << n(2))) & mask128;
        m128 += (m128 & mask64) << n(65);
        m128 &= mask128;
        m128 ^= m128 >> n(67);
        return xorshift64(xorshift64(m128 & mask64, n(35)) * PRIME_MX2 & mask64, n(28)) | XXH3_avalanche(m128 >> n(64)) << n(64);
    }
}
function XXH3_len_9to16_128b(data, key64, seed) {
    const len = data.byteLength;
    assert(len >= 9 && len <= 16);
    {
        const bitflipl = (readBigUInt64LE(key64, 32) ^ readBigUInt64LE(key64, 40)) + seed & mask64;
        const bitfliph = (readBigUInt64LE(key64, 48) ^ readBigUInt64LE(key64, 56)) - seed & mask64;
        const ll1 = readBigUInt64LE(data);
        let ll2 = readBigUInt64LE(data, len - 8);
        let m128 = (ll1 ^ ll2 ^ bitflipl) * PRIME64_1;
        const m128_l = (m128 & mask64) + (n(len - 1) << n(54));
        m128 = m128 & (mask128 ^ mask64) | m128_l; // eqv. to adding only to lower 64b
        ll2 ^= bitfliph;
        m128 += ll2 + (ll2 & mask32) * (PRIME32_2 - n(1)) << n(64);
        m128 &= mask128;
        m128 ^= bswap64(m128 >> n(64));
        let h128 = (m128 & mask64) * PRIME64_2;
        h128 += (m128 >> n(64)) * PRIME64_2 << n(64);
        h128 &= mask128;
        return XXH3_avalanche(h128 & mask64) | XXH3_avalanche(h128 >> n(64)) << n(64);
    }
}
function XXH3_len_0to16_128b(data, seed) {
    const len = data.byteLength;
    assert(len <= 16);
    if (len > 8) return XXH3_len_9to16_128b(data, kkey, seed);
    if (len >= 4) return XXH3_len_4to8_128b(data, kkey, seed);
    if (len > 0) return XXH3_len_1to3_128b(data, kkey, seed);
    return XXH3_avalanche64(seed ^ readBigUInt64LE(kkey, 64) ^ readBigUInt64LE(kkey, 72)) | XXH3_avalanche64(seed ^ readBigUInt64LE(kkey, 80) ^ readBigUInt64LE(kkey, 88)) << n(64);
}
function inv64(x) {
    // NOTE: `AND` fixes signedness (but because of 2's complement we need to re-add 1)
    return ~x + n(1) & mask64;
}
function XXH3_len_17to128_128b(data, secret, seed) {
    let acc = n(data.byteLength) * PRIME64_1 & mask64;
    let i = n(data.byteLength - 1) / n(32);
    while(i >= 0){
        const ni = Number(i);
        acc = XXH3_mix32B(acc, getView(data, 16 * ni), getView(data, data.byteLength - 16 * (ni + 1)), getView(secret, 32 * ni), seed);
        i--;
    }
    let h128l = acc + (acc >> n(64)) & mask64;
    h128l = XXH3_avalanche(h128l);
    let h128h = (acc & mask64) * PRIME64_1 + (acc >> n(64)) * PRIME64_4 + (n(data.byteLength) - seed & mask64) * PRIME64_2;
    h128h &= mask64;
    h128h = inv64(XXH3_avalanche(h128h));
    return h128l | h128h << n(64);
}
function XXH3_len_129to240_128b(data, secret, seed) {
    let acc = n(data.byteLength) * PRIME64_1 & mask64;
    for(let i = 32; i < 160; i += 32){
        acc = XXH3_mix32B(acc, getView(data, i - 32), getView(data, i - 16), getView(secret, i - 32), seed);
    }
    acc = XXH3_avalanche(acc & mask64) | XXH3_avalanche(acc >> n(64)) << n(64);
    for(let i = 160; i <= data.byteLength; i += 32){
        acc = XXH3_mix32B(acc, getView(data, i - 32), getView(data, i - 16), getView(secret, 3 + i - 160), seed);
    }
    acc = XXH3_mix32B(acc, getView(data, data.byteLength - 16), getView(data, data.byteLength - 32), getView(secret, 136 - 17 - 16), inv64(seed));
    let h128l = acc + (acc >> n(64)) & mask64;
    h128l = XXH3_avalanche(h128l);
    let h128h = (acc & mask64) * PRIME64_1 + (acc >> n(64)) * PRIME64_4 + (n(data.byteLength) - seed & mask64) * PRIME64_2;
    h128h &= mask64;
    h128h = inv64(XXH3_avalanche(h128h));
    return h128l | h128h << n(64);
}
function XXH3_128(data, seed = n(0)) {
    const len = data.byteLength;
    if (len <= 16) return XXH3_len_0to16_128b(data, seed);
    if (len <= 128) return XXH3_len_17to128_128b(data, kkey, seed);
    if (len <= 240) return XXH3_len_129to240_128b(data, kkey, seed);
    return XXH3_hashLong_128b(data, kkey, seed);
}
function xxh128ToBytes(hash128) {
    const result = new Uint8Array(16);
    const view = new DataView(result.buffer);
    // Extract low and high 64-bit values
    const low64 = hash128 & mask64;
    const high64 = hash128 >> n(64);
    // Write in big-endian order to match Python's xxhash.digest() output
    // Python outputs: [high64 bytes][low64 bytes], each in big-endian
    view.setBigUint64(0, high64, false); // high 64 bits, big-endian
    view.setBigUint64(8, low64, false); // low 64 bits, big-endian
    return result;
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/_uuid.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "assertUuid",
    ()=>assertUuid,
    "getUuidVersion",
    ()=>getUuidVersion,
    "nonCryptographicUuid7Deterministic",
    ()=>nonCryptographicUuid7Deterministic,
    "uuid7FromTime",
    ()=>uuid7FromTime,
    "warnIfNotUuidV7",
    ()=>warnIfNotUuidV7
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v7$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__default__as__v7$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v7.js [app-route] (ecmascript) <export default as v7>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$warn$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/warn.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$xxhash$2f$xxhash$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/xxhash/xxhash.js [app-route] (ecmascript)");
// Relaxed UUID validation regex (allows any valid UUID format including nil UUIDs)
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
;
;
;
let UUID7_WARNING_EMITTED = false;
function assertUuid(str, which) {
    // Use relaxed regex validation instead of strict uuid.validate()
    // This allows edge cases like nil UUIDs or test UUIDs that might not pass strict validation
    if (!UUID_REGEX.test(str)) {
        const msg = which !== undefined ? `Invalid UUID for ${which}: ${str}` : `Invalid UUID: ${str}`;
        throw new Error(msg);
    }
    return str;
}
function uuid7FromTime(timestamp) {
    const msecs = typeof timestamp === "string" ? Date.parse(timestamp) : timestamp;
    // Work around uuid@10 behavior where providing only { msecs }
    // may not set the internal timestamp used for stringification.
    // Providing a seq ensures the implementation updates its internal state
    // and encodes the provided milliseconds into the UUID bytes.
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v7$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__default__as__v7$3e$__["v7"])({
        msecs,
        seq: 0
    });
}
function getUuidVersion(uuidStr) {
    if (!UUID_REGEX.test(uuidStr)) {
        return null;
    }
    // Version is in bits 48-51
    // Format: xxxxxxxx-xxxx-Vxxx-xxxx-xxxxxxxxxxxx
    const versionChar = uuidStr[14];
    return parseInt(versionChar, 16);
}
function warnIfNotUuidV7(uuidStr, _idType) {
    const version = getUuidVersion(uuidStr);
    if (version !== null && version !== 7 && !UUID7_WARNING_EMITTED) {
        UUID7_WARNING_EMITTED = true;
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$warn$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["warnOnce"])(`LangSmith now uses UUID v7 for run and trace identifiers. ` + `This warning appears when passing custom IDs. ` + `Please use: import { uuidv7 } from 'langsmith'; const id = uuidv7(); ` + `Future versions will require UUID v7.`);
    }
}
/**
 * Convert a UUID string to its 16-byte representation.
 * @param uuidStr - The UUID string (with or without dashes)
 * @returns A Uint8Array containing the 16 bytes of the UUID
 */ function uuidToBytes(uuidStr) {
    const hex = uuidStr.replace(/-/g, "");
    const bytes = new Uint8Array(16);
    for(let i = 0; i < 16; i++){
        bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    return bytes;
}
/**
 * Convert 16 bytes to a UUID string.
 * @param bytes - A Uint8Array containing 16 bytes
 * @returns A UUID string in standard format
 */ function bytesToUuid(bytes) {
    const hex = Array.from(bytes).map((b)=>b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
// Reuse TextEncoder instance for performance
const _textEncoder = new TextEncoder();
/**
 * Generates a 16-byte fingerprint for deterministic UUID generation using XXH3-128.
 *
 * XXH3 is an extremely fast, non-cryptographic hash function that provides excellent
 * collision resistance. It's widely used in production systems and compatible with
 * xxHash implementations in other languages.
 *
 * See: https://github.com/Cyan4973/xxHash
 *
 * @param str - The input string to hash
 * @returns A Uint8Array containing 16 bytes of hash output
 */ function _fastHash128(str) {
    const data = _textEncoder.encode(str);
    // Compute XXH3-128 hash and convert to bytes
    const hash128 = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$xxhash$2f$xxhash$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["XXH3_128"])(data);
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$xxhash$2f$xxhash$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["xxh128ToBytes"])(hash128);
}
function nonCryptographicUuid7Deterministic(originalId, key) {
    // Generate deterministic bytes from hash of original + key
    const hashInput = `${originalId}:${key}`;
    const h = _fastHash128(hashInput);
    // Build new UUID7:
    // UUID7 structure (RFC 9562):
    // [0-5]  48 bits: unix_ts_ms (timestamp in milliseconds)
    // [6]    4 bits: version (0111 = 7) + 4 bits rand_a
    // [7]    8 bits: rand_a (continued)
    // [8]    2 bits: variant (10) + 6 bits rand_b
    // [9-15] 56 bits: rand_b (continued)
    const b = new Uint8Array(16);
    // Check if original is UUID v7 - if so, preserve its timestamp
    // If not, use current time to ensure the derived UUID has a valid timestamp
    const version = getUuidVersion(originalId);
    if (version === 7) {
        // Preserve timestamp from original UUID7 (bytes 0-5)
        const originalBytes = uuidToBytes(originalId);
        b.set(originalBytes.slice(0, 6), 0);
    } else {
        // Generate fresh timestamp for non-UUID7 inputs
        // This matches the uuid npm package's v7 implementation:
        // https://github.com/uuidjs/uuid/blob/main/src/v7.ts
        const msecs = Date.now();
        b[0] = msecs / 0x10000000000 & 0xff;
        b[1] = msecs / 0x100000000 & 0xff;
        b[2] = msecs / 0x1000000 & 0xff;
        b[3] = msecs / 0x10000 & 0xff;
        b[4] = msecs / 0x100 & 0xff;
        b[5] = msecs & 0xff;
    }
    // Set version 7 (0111) in high nibble + 4 bits from hash
    b[6] = 0x70 | h[0] & 0x0f;
    // rand_a continued (8 bits from hash)
    b[7] = h[1];
    // Set variant (10) in high 2 bits + 6 bits from hash
    b[8] = 0x80 | h[2] & 0x3f;
    // rand_b (56 bits = 7 bytes from hash)
    b.set(h.slice(3, 10), 9);
    return bytesToUuid(b);
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/uuid.js [app-route] (ecmascript) <locals>", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "uuid7",
    ()=>uuid7
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v7$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__default__as__v7$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v7.js [app-route] (ecmascript) <export default as v7>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/_uuid.js [app-route] (ecmascript)");
;
;
function uuid7() {
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v7$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__default__as__v7$3e$__["v7"])();
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/fs.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "existsSync",
    ()=>existsSync,
    "mkdir",
    ()=>mkdir,
    "mkdirSync",
    ()=>mkdirSync,
    "path",
    ()=>path,
    "readFileSync",
    ()=>readFileSync,
    "readdir",
    ()=>readdir,
    "renameSync",
    ()=>renameSync,
    "stat",
    ()=>stat,
    "unlink",
    ()=>unlink,
    "unlinkSync",
    ()=>unlinkSync,
    "writeFileAtomic",
    ()=>writeFileAtomic,
    "writeFileSync",
    ()=>writeFileSync
]);
/**
 * File system abstraction (Node.js version).
 *
 * This file is swapped with fs.browser.ts for browser builds
 * via the package.json browser field.
 */ var __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$fs__$5b$external$5d$__$28$node$3a$fs$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/node:fs [external] (node:fs, cjs)");
var __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$fs$2f$promises__$5b$external$5d$__$28$node$3a$fs$2f$promises$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/node:fs/promises [external] (node:fs/promises, cjs)");
var __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$path__$5b$external$5d$__$28$node$3a$path$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/node:path [external] (node:path, cjs)");
;
;
;
const path = __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$path__$5b$external$5d$__$28$node$3a$path$2c$__cjs$29$__;
async function mkdir(dir) {
    await __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$fs$2f$promises__$5b$external$5d$__$28$node$3a$fs$2f$promises$2c$__cjs$29$__["mkdir"](dir, {
        recursive: true
    });
}
async function writeFileAtomic(filePath, content) {
    const tempPath = `${filePath}.tmp`;
    await __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$fs$2f$promises__$5b$external$5d$__$28$node$3a$fs$2f$promises$2c$__cjs$29$__["writeFile"](tempPath, content, {
        encoding: "utf8",
        mode: 0o600
    });
    await __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$fs$2f$promises__$5b$external$5d$__$28$node$3a$fs$2f$promises$2c$__cjs$29$__["rename"](tempPath, filePath);
}
async function readdir(dir) {
    return __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$fs$2f$promises__$5b$external$5d$__$28$node$3a$fs$2f$promises$2c$__cjs$29$__["readdir"](dir);
}
async function stat(filePath) {
    return __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$fs$2f$promises__$5b$external$5d$__$28$node$3a$fs$2f$promises$2c$__cjs$29$__["stat"](filePath);
}
async function unlink(filePath) {
    await __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$fs$2f$promises__$5b$external$5d$__$28$node$3a$fs$2f$promises$2c$__cjs$29$__["unlink"](filePath);
}
function existsSync(p) {
    return __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$fs__$5b$external$5d$__$28$node$3a$fs$2c$__cjs$29$__["existsSync"](p);
}
function mkdirSync(dir) {
    __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$fs__$5b$external$5d$__$28$node$3a$fs$2c$__cjs$29$__["mkdirSync"](dir, {
        recursive: true
    });
}
function writeFileSync(filePath, content) {
    __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$fs__$5b$external$5d$__$28$node$3a$fs$2c$__cjs$29$__["writeFileSync"](filePath, content);
}
function renameSync(oldPath, newPath) {
    __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$fs__$5b$external$5d$__$28$node$3a$fs$2c$__cjs$29$__["renameSync"](oldPath, newPath);
}
function unlinkSync(filePath) {
    __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$fs__$5b$external$5d$__$28$node$3a$fs$2c$__cjs$29$__["unlinkSync"](filePath);
}
function readFileSync(filePath) {
    return __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$fs__$5b$external$5d$__$28$node$3a$fs$2c$__cjs$29$__["readFileSync"](filePath, "utf-8");
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/prompt_cache/index.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "Cache",
    ()=>Cache,
    "PromptCache",
    ()=>PromptCache,
    "configureGlobalPromptCache",
    ()=>configureGlobalPromptCache,
    "promptCacheSingleton",
    ()=>promptCacheSingleton
]);
/**
 * Prompt caching module for LangSmith SDK.
 *
 * Provides an LRU cache with background refresh for prompt caching.
 * Uses stale-while-revalidate pattern for optimal performance.
 *
 * Works in all environments. File operations (dump/load) use the shared
 * fs abstraction which is swapped for browser builds via package.json
 * browser field (no-ops in browser — cache just doesn't persist).
 */ var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/fs.js [app-route] (ecmascript)");
;
/**
 * Check if a cache entry is stale based on TTL.
 */ function isStale(entry, ttlSeconds) {
    if (ttlSeconds === null) {
        return false; // Infinite TTL, never stale
    }
    const ageMs = Date.now() - entry.createdAt;
    return ageMs > ttlSeconds * 1000;
}
class PromptCache {
    constructor(config = {}){
        Object.defineProperty(this, "cache", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: new Map()
        });
        Object.defineProperty(this, "maxSize", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "ttlSeconds", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "refreshIntervalSeconds", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "refreshTimer", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "_metrics", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: {
                hits: 0,
                misses: 0,
                refreshes: 0,
                refreshErrors: 0
            }
        });
        this.configure(config);
    }
    /**
     * Get cache performance metrics.
     */ get metrics() {
        return {
            ...this._metrics
        };
    }
    /**
     * Get total cache requests (hits + misses).
     */ get totalRequests() {
        return this._metrics.hits + this._metrics.misses;
    }
    /**
     * Get cache hit rate (0.0 to 1.0).
     */ get hitRate() {
        const total = this.totalRequests;
        return total > 0 ? this._metrics.hits / total : 0;
    }
    /**
     * Reset all metrics to zero.
     */ resetMetrics() {
        this._metrics = {
            hits: 0,
            misses: 0,
            refreshes: 0,
            refreshErrors: 0
        };
    }
    /**
     * Get a value from cache.
     *
     * Returns the cached value or undefined if not found.
     * Stale entries are still returned (background refresh handles updates).
     */ get(key, refreshFunc) {
        // If max_size is 0, cache is disabled
        if (this.maxSize === 0) {
            return undefined;
        }
        const entry = this.cache.get(key);
        if (!entry) {
            this._metrics.misses += 1;
            return undefined;
        }
        // Move to end for LRU (delete and re-add)
        this.cache.delete(key);
        this.cache.set(key, {
            ...entry,
            refreshFunc
        });
        this._metrics.hits += 1;
        return entry.value;
    }
    /**
     * Set a value in the cache.
     */ set(key, value, refreshFunc) {
        // If max_size is 0, cache is disabled - do nothing
        if (this.maxSize === 0) {
            return;
        }
        if (this.refreshTimer === undefined) {
            this.startRefreshLoop();
        }
        // Check if we need to evict (and key is new)
        if (!this.cache.has(key) && this.cache.size >= this.maxSize) {
            // Evict oldest (first item in Map)
            const oldestKey = this.cache.keys().next().value;
            if (oldestKey !== undefined) {
                this.cache.delete(oldestKey);
            }
        }
        const entry = {
            value,
            createdAt: Date.now(),
            refreshFunc
        };
        // Delete first to ensure it's at the end
        this.cache.delete(key);
        this.cache.set(key, entry);
    }
    /**
     * Remove a specific entry from cache.
     */ invalidate(key) {
        this.cache.delete(key);
    }
    /**
     * Clear all cache entries.
     */ clear() {
        this.cache.clear();
    }
    /**
     * Get the number of entries in the cache.
     */ get size() {
        return this.cache.size;
    }
    /**
     * Stop background refresh.
     * Should be called when the client is being cleaned up.
     */ stop() {
        if (this.refreshTimer) {
            clearInterval(this.refreshTimer);
            this.refreshTimer = undefined;
        }
    }
    /**
     * Dump cache contents to a JSON file for offline use.
     */ dump(filePath) {
        const entries = {};
        for (const [key, entry] of this.cache.entries()){
            entries[key] = entry.value;
        }
        const dir = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["path"].dirname(filePath);
        if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["existsSync"])(dir)) {
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["mkdirSync"])(dir);
        }
        const tempPath = `${filePath}.tmp`;
        try {
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["writeFileSync"])(tempPath, JSON.stringify({
                entries
            }, null, 2));
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["renameSync"])(tempPath, filePath);
        } catch (e) {
            if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["existsSync"])(tempPath)) {
                (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["unlinkSync"])(tempPath);
            }
            throw e;
        }
    }
    /**
     * Load cache contents from a JSON file.
     *
     * Loaded entries get a fresh TTL starting from load time.
     *
     * @returns Number of entries loaded.
     */ load(filePath) {
        if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["existsSync"])(filePath)) {
            return 0;
        }
        let entries;
        try {
            const content = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["readFileSync"])(filePath);
            const data = JSON.parse(content);
            entries = data.entries ?? null;
        } catch  {
            return 0;
        }
        if (!entries) {
            return 0;
        }
        let loaded = 0;
        const now = Date.now();
        for (const [key, value] of Object.entries(entries)){
            if (this.cache.size >= this.maxSize) {
                break;
            }
            const entry = {
                value: value,
                createdAt: now
            };
            this.cache.set(key, entry);
            loaded += 1;
        }
        return loaded;
    }
    /**
     * Start the background refresh loop.
     */ startRefreshLoop() {
        this.stop();
        if (this.ttlSeconds !== null) {
            this.refreshTimer = setInterval(()=>{
                this.refreshStaleEntries().catch((e)=>{
                    // Log but don't die - keep the refresh loop running
                    console.warn("Unexpected error in cache refresh loop:", e);
                });
            }, this.refreshIntervalSeconds * 1000);
            // Don't block Node.js from exiting
            if (this.refreshTimer.unref) {
                this.refreshTimer.unref();
            }
        }
    }
    /**
     * Get list of stale cache keys.
     */ getStaleEntries() {
        const staleEntries = [];
        for (const [key, value] of this.cache.entries()){
            if (isStale(value, this.ttlSeconds)) {
                staleEntries.push([
                    key,
                    value
                ]);
            }
        }
        return staleEntries;
    }
    /**
     * Check for stale entries and refresh them.
     */ async refreshStaleEntries() {
        const staleEntries = this.getStaleEntries();
        if (staleEntries.length === 0) {
            return;
        }
        for (const [key, value] of staleEntries){
            if (value.refreshFunc !== undefined) {
                try {
                    const newValue = await value.refreshFunc();
                    this.set(key, newValue, value.refreshFunc);
                    this._metrics.refreshes += 1;
                } catch (e) {
                    // Keep stale data on refresh failure
                    this._metrics.refreshErrors += 1;
                    console.warn(`Failed to refresh cache entry ${key}:`, e);
                }
            }
        }
    }
    configure(config) {
        this.stop();
        this.refreshIntervalSeconds = config.refreshIntervalSeconds ?? 60;
        this.maxSize = config.maxSize ?? 100;
        this.ttlSeconds = config.ttlSeconds ?? 5 * 60;
    }
}
const promptCacheSingleton = new PromptCache();
function configureGlobalPromptCache(config) {
    promptCacheSingleton.configure(config);
}
class Cache extends PromptCache {
    constructor(config = {}){
        console.warn("The 'Cache' class is deprecated and will be removed in a future version. " + "Use 'PromptCache' instead.");
        super(config);
    }
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/index.js [app-route] (ecmascript) <locals>", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "LS_MESSAGE_VIEW_EXCLUDE",
    ()=>LS_MESSAGE_VIEW_EXCLUDE,
    "__version__",
    ()=>__version__
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$client$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/client.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$run_trees$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/run_trees.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$fetch$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/singletons/fetch.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$project$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/project.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/uuid.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompt_cache$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/prompt_cache/index.js [app-route] (ecmascript)");
;
;
;
;
;
;
const __version__ = "0.7.5";
const LS_MESSAGE_VIEW_EXCLUDE = "ls_message_view_exclude";
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/env.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "getEnv",
    ()=>getEnv,
    "getEnvironmentVariable",
    ()=>getEnvironmentVariable,
    "getLangSmithEnvVarsMetadata",
    ()=>getLangSmithEnvVarsMetadata,
    "getLangSmithEnvironmentVariable",
    ()=>getLangSmithEnvironmentVariable,
    "getLangSmithEnvironmentVariables",
    ()=>getLangSmithEnvironmentVariables,
    "getOtelEnabled",
    ()=>getOtelEnabled,
    "getRuntimeEnvironment",
    ()=>getRuntimeEnvironment,
    "getShas",
    ()=>getShas,
    "isBrowser",
    ()=>isBrowser,
    "isDeno",
    ()=>isDeno,
    "isJsDom",
    ()=>isJsDom,
    "isNode",
    ()=>isNode,
    "isWebWorker",
    ()=>isWebWorker,
    "resolveTracingMode",
    ()=>resolveTracingMode,
    "setEnvironmentVariable",
    ()=>setEnvironmentVariable
]);
// Inlined from https://github.com/flexdinesh/browser-or-node
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/index.js [app-route] (ecmascript) <locals>");
;
let globalEnv;
const isBrowser = ()=>("TURBOPACK compile-time value", "undefined") !== "undefined" && typeof window.document !== "undefined";
const isWebWorker = ()=>typeof globalThis === "object" && globalThis.constructor && globalThis.constructor.name === "DedicatedWorkerGlobalScope";
const isJsDom = ()=>("TURBOPACK compile-time value", "undefined") !== "undefined" && window.name === "nodejs" || typeof navigator !== "undefined" && navigator.userAgent.includes("jsdom");
const isDeno = ()=>typeof Deno !== "undefined";
const isNode = ()=>typeof process !== "undefined" && typeof process.versions !== "undefined" && typeof process.versions.node !== "undefined" && !isDeno();
const getEnv = ()=>{
    if (globalEnv) {
        return globalEnv;
    }
    // @ts-expect-error Bun types are not imported due to conflicts with Node types
    if (typeof Bun !== "undefined") {
        globalEnv = "bun";
    } else if (isBrowser()) {
        globalEnv = "browser";
    } else if (isNode()) {
        globalEnv = "node";
    } else if (isWebWorker()) {
        globalEnv = "webworker";
    } else if (isJsDom()) {
        globalEnv = "jsdom";
    } else if (isDeno()) {
        globalEnv = "deno";
    } else {
        globalEnv = "other";
    }
    return globalEnv;
};
let runtimeEnvironment;
function getRuntimeEnvironment() {
    if (runtimeEnvironment === undefined) {
        const env = getEnv();
        const releaseEnv = getShas();
        runtimeEnvironment = {
            library: "langsmith",
            runtime: env,
            sdk: "langsmith-js",
            sdk_version: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["__version__"],
            ...releaseEnv
        };
    }
    return runtimeEnvironment;
}
function getLangSmithEnvVarsMetadata() {
    const allEnvVars = getLangSmithEnvironmentVariables();
    const envVars = {};
    const excluded = [
        "LANGCHAIN_API_KEY",
        "LANGCHAIN_ENDPOINT",
        "LANGCHAIN_TRACING_V2",
        "LANGCHAIN_PROJECT",
        "LANGCHAIN_SESSION",
        "LANGSMITH_API_KEY",
        "LANGSMITH_ENDPOINT",
        "LANGSMITH_TRACING_V2",
        "LANGSMITH_CONFIG_FILE",
        "LANGSMITH_PROJECT",
        "LANGSMITH_SESSION"
    ];
    for (const [key, value] of Object.entries(allEnvVars)){
        if (typeof value === "string" && !excluded.includes(key) && !key.toLowerCase().includes("key") && !key.toLowerCase().includes("secret") && !key.toLowerCase().includes("token")) {
            if (key === "LANGCHAIN_REVISION_ID") {
                envVars["revision_id"] = value;
            } else {
                envVars[key] = value;
            }
        }
    }
    return envVars;
}
function getLangSmithEnvironmentVariables() {
    const envVars = {};
    try {
        // Check for Node.js environment
        // eslint-disable-next-line no-process-env
        if (typeof process !== "undefined" && process.env) {
            // eslint-disable-next-line no-process-env
            for (const [key, value] of Object.entries(process.env)){
                if ((key.startsWith("LANGCHAIN_") || key.startsWith("LANGSMITH_")) && value != null) {
                    if ((key.toLowerCase().includes("key") || key.toLowerCase().includes("secret") || key.toLowerCase().includes("token")) && typeof value === "string") {
                        envVars[key] = value.slice(0, 2) + "*".repeat(value.length - 4) + value.slice(-2);
                    } else {
                        envVars[key] = value;
                    }
                }
            }
        }
    } catch (_e) {
    // Catch any errors that might occur while trying to access environment variables
    }
    return envVars;
}
function getEnvironmentVariable(name) {
    // Certain Deno setups will throw an error if you try to access environment variables
    // https://github.com/hwchase17/langchainjs/issues/1412
    try {
        return typeof process !== "undefined" ? process.env?.[name] : undefined;
    } catch (_e) {
        return undefined;
    }
}
function getLangSmithEnvironmentVariable(name) {
    return getEnvironmentVariable(`LANGSMITH_${name}`) || getEnvironmentVariable(`LANGCHAIN_${name}`);
}
function setEnvironmentVariable(name, value) {
    if (typeof process !== "undefined") {
        // eslint-disable-next-line no-process-env
        process.env[name] = value;
    }
}
let cachedCommitSHAs;
function getShas() {
    if (cachedCommitSHAs !== undefined) {
        return cachedCommitSHAs;
    }
    const common_release_envs = [
        "VERCEL_GIT_COMMIT_SHA",
        "NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA",
        "COMMIT_REF",
        "RENDER_GIT_COMMIT",
        "CI_COMMIT_SHA",
        "CIRCLE_SHA1",
        "CF_PAGES_COMMIT_SHA",
        "REACT_APP_GIT_SHA",
        "SOURCE_VERSION",
        "GITHUB_SHA",
        "TRAVIS_COMMIT",
        "GIT_COMMIT",
        "BUILD_VCS_NUMBER",
        "bamboo_planRepository_revision",
        "Build.SourceVersion",
        "BITBUCKET_COMMIT",
        "DRONE_COMMIT_SHA",
        "SEMAPHORE_GIT_SHA",
        "BUILDKITE_COMMIT"
    ];
    const shas = {};
    for (const env of common_release_envs){
        const envVar = getEnvironmentVariable(env);
        if (envVar !== undefined) {
            shas[env] = envVar;
        }
    }
    cachedCommitSHAs = shas;
    return shas;
}
function getOtelEnabled() {
    return getEnvironmentVariable("OTEL_ENABLED") === "true" || getLangSmithEnvironmentVariable("OTEL_ENABLED") === "true";
}
const _VALID_TRACING_MODES = new Set([
    "langsmith",
    "otel"
]);
function resolveTracingMode(configValue) {
    if (configValue !== undefined) {
        return configValue;
    }
    const envMode = getLangSmithEnvironmentVariable("TRACING_MODE");
    if (envMode !== undefined && envMode !== "") {
        const lower = envMode.toLowerCase();
        if (!_VALID_TRACING_MODES.has(lower)) {
            throw new Error(`Invalid LANGSMITH_TRACING_MODE=${JSON.stringify(envMode)}. ` + `Must be one of: ${[
                ..._VALID_TRACING_MODES
            ].sort().join(", ")}`);
        }
        if (getOtelEnabled()) {
            console.warn("Both LANGSMITH_TRACING_MODE and the legacy OTEL_ENABLED / " + "LANGSMITH_OTEL_ENABLED env vars are set. " + "LANGSMITH_TRACING_MODE takes precedence.");
        }
        return lower;
    }
    // Fall back to legacy env var
    if (getOtelEnabled()) {
        return "otel";
    }
    return "langsmith";
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/singletons/otel.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "OTELProviderSingleton",
    ()=>OTELProviderSingleton,
    "getDefaultOTLPTracerComponents",
    ()=>getDefaultOTLPTracerComponents,
    "getOTELContext",
    ()=>getOTELContext,
    "getOTELTrace",
    ()=>getOTELTrace,
    "setDefaultOTLPTracerComponents",
    ()=>setDefaultOTLPTracerComponents,
    "setOTELInstances",
    ()=>setOTELInstances
]);
// Should not import any OTEL packages to avoid pulling in optional deps.
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/env.js [app-route] (ecmascript)");
;
class MockTracer {
    constructor(){
        Object.defineProperty(this, "hasWarned", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: false
        });
    }
    startActiveSpan(_name, ...args) {
        if (!this.hasWarned && (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["resolveTracingMode"])() === "otel") {
            console.warn("OTel tracing mode is active (via LANGSMITH_TRACING_MODE, OTEL_ENABLED, or " + "LANGSMITH_OTEL_ENABLED), but the required OTEL instances have not been initialized. " + 'Please add:\n```\nimport { initializeOTEL } from "langsmith/experimental/otel/setup";\ninitializeOTEL();\n```\nat the beginning of your code.');
            this.hasWarned = true;
        }
        // Handle different overloads:
        // startActiveSpan(name, fn)
        // startActiveSpan(name, options, fn)
        // startActiveSpan(name, options, context, fn)
        let fn;
        if (args.length === 1 && typeof args[0] === "function") {
            fn = args[0];
        } else if (args.length === 2 && typeof args[1] === "function") {
            fn = args[1];
        } else if (args.length === 3 && typeof args[2] === "function") {
            fn = args[2];
        }
        if (typeof fn === "function") {
            return fn();
        }
        return undefined;
    }
}
class MockOTELTrace {
    constructor(){
        Object.defineProperty(this, "mockTracer", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: new MockTracer()
        });
    }
    getTracer(_name, _version) {
        return this.mockTracer;
    }
    getActiveSpan() {
        return undefined;
    }
    setSpan(context, _span) {
        return context;
    }
    getSpan(_context) {
        return undefined;
    }
    setSpanContext(context, _spanContext) {
        return context;
    }
    getTracerProvider() {
        return undefined;
    }
    setGlobalTracerProvider(_tracerProvider) {
        return false;
    }
}
class MockOTELContext {
    active() {
        return {};
    }
    with(_context, fn) {
        return fn();
    }
}
const OTEL_TRACE_KEY = Symbol.for("ls:otel_trace");
const OTEL_CONTEXT_KEY = Symbol.for("ls:otel_context");
const OTEL_GET_DEFAULT_OTLP_TRACER_PROVIDER_KEY = Symbol.for("ls:otel_get_default_otlp_tracer_provider");
const mockOTELTrace = new MockOTELTrace();
const mockOTELContext = new MockOTELContext();
class OTELProvider {
    getTraceInstance() {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return globalThis[OTEL_TRACE_KEY] ?? mockOTELTrace;
    }
    getContextInstance() {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return globalThis[OTEL_CONTEXT_KEY] ?? mockOTELContext;
    }
    initializeGlobalInstances(otel) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (globalThis[OTEL_TRACE_KEY] === undefined) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            globalThis[OTEL_TRACE_KEY] = otel.trace;
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (globalThis[OTEL_CONTEXT_KEY] === undefined) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            globalThis[OTEL_CONTEXT_KEY] = otel.context;
        }
    }
    setDefaultOTLPTracerComponents(components) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        globalThis[OTEL_GET_DEFAULT_OTLP_TRACER_PROVIDER_KEY] = components;
    }
    getDefaultOTLPTracerComponents() {
        return globalThis[OTEL_GET_DEFAULT_OTLP_TRACER_PROVIDER_KEY] ?? undefined;
    }
}
const OTELProviderSingleton = new OTELProvider();
function getOTELTrace() {
    return OTELProviderSingleton.getTraceInstance();
}
function getOTELContext() {
    return OTELProviderSingleton.getContextInstance();
}
function setOTELInstances(otel) {
    OTELProviderSingleton.initializeGlobalInstances(otel);
}
function setDefaultOTLPTracerComponents(components) {
    OTELProviderSingleton.setDefaultOTLPTracerComponents(components);
}
function getDefaultOTLPTracerComponents() {
    return OTELProviderSingleton.getDefaultOTLPTracerComponents();
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/experimental/otel/translator.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "LangSmithToOTELTranslator",
    ()=>LangSmithToOTELTranslator
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/experimental/otel/constants.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$otel$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/singletons/otel.js [app-route] (ecmascript)");
;
;
const WELL_KNOWN_OPERATION_NAMES = {
    llm: "chat",
    tool: "execute_tool",
    retriever: "embeddings",
    embedding: "embeddings",
    prompt: "chat"
};
function getOperationName(runType) {
    return WELL_KNOWN_OPERATION_NAMES[runType] || runType;
}
function isPrimitive(value) {
    return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}
class LangSmithToOTELTranslator {
    constructor(){
        Object.defineProperty(this, "spans", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: new Map()
        });
    }
    exportBatch(operations, otelContextMap) {
        for (const op of operations){
            try {
                if (!op.run) {
                    continue;
                }
                if (op.operation === "post") {
                    const span = this.createSpanForRun(op, op.run, otelContextMap.get(op.id));
                    if (span && !op.run.end_time) {
                        this.spans.set(op.id, span);
                    }
                } else {
                    this.updateSpanForRun(op, op.run);
                }
            } catch (e) {
                console.error(`Error processing operation ${op.id}:`, e);
            }
        }
    }
    createSpanForRun(op, runInfo, otelContext) {
        const activeSpan = otelContext && (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$otel$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getOTELTrace"])().getSpan(otelContext);
        if (!activeSpan) {
            return;
        }
        try {
            return this.finishSpanSetup(activeSpan, runInfo, op);
        } catch (e) {
            console.error(`Failed to create span for run ${op.id}:`, e);
            return undefined;
        }
    }
    finishSpanSetup(span, runInfo, op) {
        // Set all attributes
        this.setSpanAttributes(span, runInfo, op);
        // Set status based on error
        if (runInfo.error) {
            span.setStatus({
                code: 2
            }); // ERROR status
            span.recordException(new Error(runInfo.error));
        } else {
            span.setStatus({
                code: 1
            }); // OK status
        }
        // End the span if end_time is present
        if (runInfo.end_time) {
            span.end(new Date(runInfo.end_time));
        }
        return span;
    }
    updateSpanForRun(op, runInfo) {
        try {
            const span = this.spans.get(op.id);
            if (!span) {
                console.debug(`No span found for run ${op.id} during update`);
                return;
            }
            // Update attributes
            this.setSpanAttributes(span, runInfo, op);
            // Update status based on error
            if (runInfo.error) {
                span.setStatus({
                    code: 2
                }); // ERROR status
                span.recordException(new Error(runInfo.error));
            } else {
                span.setStatus({
                    code: 1
                }); // OK status
            }
            // End the span if end_time is present
            const endTime = runInfo.end_time;
            if (endTime) {
                span.end(new Date(endTime));
                this.spans.delete(op.id);
            }
        } catch (e) {
            console.error(`Failed to update span for run ${op.id}:`, e);
        }
    }
    extractModelName(runInfo) {
        // Try to get model name from metadata
        if (runInfo.extra?.metadata) {
            const metadata = runInfo.extra.metadata;
            // First check for ls_model_name in metadata
            if (metadata.ls_model_name) {
                return metadata.ls_model_name;
            }
            // Then check invocation_params for model info
            if (metadata.invocation_params) {
                const invocationParams = metadata.invocation_params;
                if (invocationParams.model) {
                    return invocationParams.model;
                } else if (invocationParams.model_name) {
                    return invocationParams.model_name;
                }
            }
        }
        return;
    }
    setSpanAttributes(span, runInfo, op) {
        if ("run_type" in runInfo && runInfo.run_type) {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["LANGSMITH_RUN_TYPE"], runInfo.run_type);
            // Set GenAI attributes according to OTEL semantic conventions
            const operationName = getOperationName(runInfo.run_type || "chain");
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_OPERATION_NAME"], operationName);
        }
        if ("name" in runInfo && runInfo.name) {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["LANGSMITH_NAME"], runInfo.name);
        }
        if ("session_id" in runInfo && runInfo.session_id) {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["LANGSMITH_SESSION_ID"], runInfo.session_id);
        }
        if ("session_name" in runInfo && runInfo.session_name) {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["LANGSMITH_SESSION_NAME"], runInfo.session_name);
        }
        // Set gen_ai.system
        this.setGenAiSystem(span, runInfo);
        // Set model name if available
        const modelName = this.extractModelName(runInfo);
        if (modelName) {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_REQUEST_MODEL"], modelName);
        }
        // Set usage from metadata if available
        // This can be overriden by `run.outputs.usage_metadata` later if present.
        if (runInfo.extra?.metadata?.usage_metadata && typeof runInfo.extra.metadata.usage_metadata === "object") {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["LANGSMITH_USAGE_METADATA"], JSON.stringify(runInfo.extra.metadata.usage_metadata));
        }
        // Set token usage information
        if ("prompt_tokens" in runInfo && typeof runInfo.prompt_tokens === "number") {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_USAGE_INPUT_TOKENS"], runInfo.prompt_tokens);
        }
        if ("completion_tokens" in runInfo && typeof runInfo.completion_tokens === "number") {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_USAGE_OUTPUT_TOKENS"], runInfo.completion_tokens);
        }
        if ("total_tokens" in runInfo && typeof runInfo.total_tokens === "number") {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_USAGE_TOTAL_TOKENS"], runInfo.total_tokens);
        }
        // Set other parameters from invocation_params
        this.setInvocationParameters(span, runInfo);
        // Set metadata and tags if available
        const metadata = runInfo.extra?.metadata || {};
        for (const [key, value] of Object.entries(metadata)){
            if (value !== null && value !== undefined) {
                span.setAttribute(`${__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["LANGSMITH_METADATA"]}.${key}`, isPrimitive(value) ? String(value) : JSON.stringify(value));
            }
        }
        const tags = runInfo.tags;
        if (tags && Array.isArray(tags)) {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["LANGSMITH_TAGS"], tags.join(", "));
        } else if (tags) {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["LANGSMITH_TAGS"], String(tags));
        }
        // Support additional serialized attributes, if present
        if ("serialized" in runInfo && typeof runInfo.serialized === "object") {
            const serialized = runInfo.serialized;
            if (serialized.name) {
                span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_SERIALIZED_NAME"], String(serialized.name));
            }
            if (serialized.signature) {
                span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_SERIALIZED_SIGNATURE"], String(serialized.signature));
            }
            if (serialized.doc) {
                span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_SERIALIZED_DOC"], String(serialized.doc));
            }
        }
        // Set inputs/outputs if available
        this.setIOAttributes(span, op);
    }
    setGenAiSystem(span, runInfo) {
        // Default to "langchain" if we can't determine the system
        let system = "langchain";
        // Extract model name to determine the system
        const modelName = this.extractModelName(runInfo);
        if (modelName) {
            const modelLower = modelName.toLowerCase();
            if (modelLower.includes("anthropic") || modelLower.startsWith("claude")) {
                system = "anthropic";
            } else if (modelLower.includes("bedrock")) {
                system = "aws.bedrock";
            } else if (modelLower.includes("azure") && modelLower.includes("openai")) {
                system = "az.ai.openai";
            } else if (modelLower.includes("azure") && modelLower.includes("inference")) {
                system = "az.ai.inference";
            } else if (modelLower.includes("cohere")) {
                system = "cohere";
            } else if (modelLower.includes("deepseek")) {
                system = "deepseek";
            } else if (modelLower.includes("gemini")) {
                system = "gemini";
            } else if (modelLower.includes("groq")) {
                system = "groq";
            } else if (modelLower.includes("watson") || modelLower.includes("ibm")) {
                system = "ibm.watsonx.ai";
            } else if (modelLower.includes("mistral")) {
                system = "mistral_ai";
            } else if (modelLower.includes("gpt") || modelLower.includes("openai")) {
                system = "openai";
            } else if (modelLower.includes("perplexity") || modelLower.includes("sonar")) {
                system = "perplexity";
            } else if (modelLower.includes("vertex")) {
                system = "vertex_ai";
            } else if (modelLower.includes("xai") || modelLower.includes("grok")) {
                system = "xai";
            }
        }
        span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_SYSTEM"], system);
    }
    setInvocationParameters(span, runInfo) {
        if (!runInfo.extra?.metadata?.invocation_params) {
            return;
        }
        const invocationParams = runInfo.extra.metadata.invocation_params;
        // Set relevant invocation parameters
        if (invocationParams.max_tokens !== undefined) {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_REQUEST_MAX_TOKENS"], invocationParams.max_tokens);
        }
        if (invocationParams.temperature !== undefined) {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_REQUEST_TEMPERATURE"], invocationParams.temperature);
        }
        if (invocationParams.top_p !== undefined) {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_REQUEST_TOP_P"], invocationParams.top_p);
        }
        if (invocationParams.frequency_penalty !== undefined) {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_REQUEST_FREQUENCY_PENALTY"], invocationParams.frequency_penalty);
        }
        if (invocationParams.presence_penalty !== undefined) {
            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_REQUEST_PRESENCE_PENALTY"], invocationParams.presence_penalty);
        }
    }
    setIOAttributes(span, op) {
        if (op.run.inputs) {
            try {
                const inputs = op.run.inputs;
                if (typeof inputs === "object" && inputs !== null) {
                    if (inputs.model && Array.isArray(inputs.messages)) {
                        span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_REQUEST_MODEL"], inputs.model);
                    }
                    // Set additional request attributes if available
                    if (inputs.stream !== undefined) {
                        span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["LANGSMITH_REQUEST_STREAMING"], inputs.stream);
                    }
                    if (inputs.extra_headers) {
                        span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["LANGSMITH_REQUEST_HEADERS"], JSON.stringify(inputs.extra_headers));
                    }
                    if (inputs.extra_query) {
                        span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_REQUEST_EXTRA_QUERY"], JSON.stringify(inputs.extra_query));
                    }
                    if (inputs.extra_body) {
                        span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_REQUEST_EXTRA_BODY"], JSON.stringify(inputs.extra_body));
                    }
                }
                span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GENAI_PROMPT"], JSON.stringify(inputs));
            } catch (e) {
                console.debug(`Failed to process inputs for run ${op.id}`, e);
            }
        }
        if (op.run.outputs) {
            try {
                const outputs = op.run.outputs;
                // Extract token usage from outputs (for LLM runs)
                const tokenUsage = this.getUnifiedRunTokens(outputs);
                if (tokenUsage) {
                    span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_USAGE_INPUT_TOKENS"], tokenUsage[0]);
                    span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_USAGE_OUTPUT_TOKENS"], tokenUsage[1]);
                    span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_USAGE_TOTAL_TOKENS"], tokenUsage[0] + tokenUsage[1]);
                }
                if (outputs && typeof outputs === "object") {
                    if (outputs.model) {
                        span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_RESPONSE_MODEL"], String(outputs.model));
                    }
                    // Extract additional response attributes
                    if (outputs.id) {
                        span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_RESPONSE_ID"], outputs.id);
                    }
                    if (outputs.choices && Array.isArray(outputs.choices)) {
                        const finishReasons = outputs.choices// eslint-disable-next-line @typescript-eslint/no-explicit-any
                        .map((choice)=>choice.finish_reason)// eslint-disable-next-line @typescript-eslint/no-explicit-any
                        .filter((reason)=>reason).map(String);
                        if (finishReasons.length > 0) {
                            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_RESPONSE_FINISH_REASONS"], finishReasons.join(", "));
                        }
                    }
                    if (outputs.service_tier) {
                        span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_RESPONSE_SERVICE_TIER"], outputs.service_tier);
                    }
                    if (outputs.system_fingerprint) {
                        span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_RESPONSE_SYSTEM_FINGERPRINT"], outputs.system_fingerprint);
                    }
                    if (outputs.usage_metadata && typeof outputs.usage_metadata === "object") {
                        const usageMetadata = outputs.usage_metadata;
                        // Set usage from outputs if available
                        // This overrides the usage from metadata if present.
                        span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["LANGSMITH_USAGE_METADATA"], JSON.stringify(usageMetadata));
                        if (usageMetadata.input_token_details) {
                            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_USAGE_INPUT_TOKEN_DETAILS"], JSON.stringify(usageMetadata.input_token_details));
                        }
                        if (usageMetadata.output_token_details) {
                            span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GEN_AI_USAGE_OUTPUT_TOKEN_DETAILS"], JSON.stringify(usageMetadata.output_token_details));
                        }
                    }
                }
                span.setAttribute(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GENAI_COMPLETION"], JSON.stringify(outputs));
            } catch (e) {
                console.debug(`Failed to process outputs for run ${op.id}`, e);
            }
        }
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    getUnifiedRunTokens(outputs) {
        if (!outputs) {
            return null;
        }
        // Search in non-generations lists
        let tokenUsage = this.extractUnifiedRunTokens(outputs.usage_metadata);
        if (tokenUsage) {
            return tokenUsage;
        }
        // Find if direct kwarg in outputs
        const keys = Object.keys(outputs);
        for (const key of keys){
            const haystack = outputs[key];
            if (!haystack || typeof haystack !== "object") {
                continue;
            }
            tokenUsage = this.extractUnifiedRunTokens(haystack.usage_metadata);
            if (tokenUsage) {
                return tokenUsage;
            }
            if (haystack.lc === 1 && haystack.kwargs && typeof haystack.kwargs === "object") {
                tokenUsage = this.extractUnifiedRunTokens(haystack.kwargs.usage_metadata);
                if (tokenUsage) {
                    return tokenUsage;
                }
            }
        }
        // Find in generations
        const generations = outputs.generations || [];
        if (!Array.isArray(generations)) {
            return null;
        }
        const flatGenerations = Array.isArray(generations[0]) ? generations.flat() : generations;
        for (const generation of flatGenerations){
            if (typeof generation === "object" && generation.message && typeof generation.message === "object" && generation.message.kwargs && typeof generation.message.kwargs === "object") {
                tokenUsage = this.extractUnifiedRunTokens(generation.message.kwargs.usage_metadata);
                if (tokenUsage) {
                    return tokenUsage;
                }
            }
        }
        return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    extractUnifiedRunTokens(outputs) {
        if (!outputs || typeof outputs !== "object") {
            return null;
        }
        if (typeof outputs.input_tokens !== "number" || typeof outputs.output_tokens !== "number") {
            return null;
        }
        return [
            outputs.input_tokens,
            outputs.output_tokens
        ];
    }
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/is-network-error/index.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>isNetworkError
]);
/* eslint-disable */ // @ts-nocheck
// is-network-error vendored to avoid import issues
// Source: https://github.com/sindresorhus/is-network-error
const objectToString = Object.prototype.toString;
const isError = (value)=>objectToString.call(value) === "[object Error]";
const errorMessages = new Set([
    "network error",
    "Failed to fetch",
    "NetworkError when attempting to fetch resource.",
    "The Internet connection appears to be offline.",
    "Network request failed",
    "fetch failed",
    "terminated",
    " A network error occurred.",
    "Network connection lost"
]);
function isNetworkError(error) {
    const isValid = error && isError(error) && error.name === "TypeError" && typeof error.message === "string";
    if (!isValid) {
        return false;
    }
    const { message, stack } = error;
    // Safari 17+ has generic message but no stack for network errors
    if (message === "Load failed") {
        return stack === undefined || // Sentry adds its own stack trace to the fetch error, so also check for that
        "__sentry_captured__" in error;
    }
    // Deno network errors start with specific text
    if (message.startsWith("error sending request for url")) {
        return true;
    }
    // Standard network error messages
    return errorMessages.has(message);
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/p-retry/index.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "AbortError",
    ()=>AbortError,
    "default",
    ()=>pRetry,
    "makeRetriable",
    ()=>makeRetriable
]);
/* eslint-disable */ // @ts-nocheck
// p-retry code vendored to avoid import issues
// Source: https://github.com/sindresorhus/p-retry
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$is$2d$network$2d$error$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/is-network-error/index.js [app-route] (ecmascript)");
;
function validateRetries(retries) {
    if (typeof retries === "number") {
        if (retries < 0) {
            throw new TypeError("Expected `retries` to be a non-negative number.");
        }
        if (Number.isNaN(retries)) {
            throw new TypeError("Expected `retries` to be a valid number or Infinity, got NaN.");
        }
    } else if (retries !== undefined) {
        throw new TypeError("Expected `retries` to be a number or Infinity.");
    }
}
function validateNumberOption(name, value, { min = 0, allowInfinity = false } = {}) {
    if (value === undefined) {
        return;
    }
    if (typeof value !== "number" || Number.isNaN(value)) {
        throw new TypeError(`Expected \`${name}\` to be a number${allowInfinity ? " or Infinity" : ""}.`);
    }
    if (!allowInfinity && !Number.isFinite(value)) {
        throw new TypeError(`Expected \`${name}\` to be a finite number.`);
    }
    if (value < min) {
        throw new TypeError(`Expected \`${name}\` to be \u2265 ${min}.`);
    }
}
class AbortError extends Error {
    constructor(message){
        super();
        if (message instanceof Error) {
            this.originalError = message;
            ({ message } = message);
        } else {
            this.originalError = new Error(message);
            this.originalError.stack = this.stack;
        }
        this.name = "AbortError";
        this.message = message;
    }
}
function calculateDelay(retriesConsumed, options) {
    const attempt = Math.max(1, retriesConsumed + 1);
    const random = options.randomize ? Math.random() + 1 : 1;
    let timeout = Math.round(random * options.minTimeout * options.factor ** (attempt - 1));
    timeout = Math.min(timeout, options.maxTimeout);
    return timeout;
}
function calculateRemainingTime(start, max) {
    if (!Number.isFinite(max)) {
        return max;
    }
    return max - (performance.now() - start);
}
async function onAttemptFailure({ error, attemptNumber, retriesConsumed, startTime, options }) {
    const normalizedError = error instanceof Error ? error : new TypeError(`Non-error was thrown: "${error}". You should only throw errors.`);
    if (normalizedError instanceof AbortError) {
        throw normalizedError.originalError;
    }
    const retriesLeft = Number.isFinite(options.retries) ? Math.max(0, options.retries - retriesConsumed) : options.retries;
    const maxRetryTime = options.maxRetryTime ?? Number.POSITIVE_INFINITY;
    const context = Object.freeze({
        error: normalizedError,
        attemptNumber,
        retriesLeft,
        retriesConsumed
    });
    await options.onFailedAttempt(context);
    if (calculateRemainingTime(startTime, maxRetryTime) <= 0) {
        throw normalizedError;
    }
    const consumeRetry = await options.shouldConsumeRetry(context);
    const remainingTime = calculateRemainingTime(startTime, maxRetryTime);
    if (remainingTime <= 0 || retriesLeft <= 0) {
        throw normalizedError;
    }
    if (normalizedError instanceof TypeError && !(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$is$2d$network$2d$error$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"])(normalizedError)) {
        if (consumeRetry) {
            throw normalizedError;
        }
        options.signal?.throwIfAborted();
        return false;
    }
    if (!await options.shouldRetry(context)) {
        throw normalizedError;
    }
    if (!consumeRetry) {
        options.signal?.throwIfAborted();
        return false;
    }
    const delayTime = calculateDelay(retriesConsumed, options);
    const finalDelay = Math.min(delayTime, remainingTime);
    if (finalDelay > 0) {
        await new Promise((resolve, reject)=>{
            const onAbort = ()=>{
                clearTimeout(timeoutToken);
                options.signal?.removeEventListener("abort", onAbort);
                reject(options.signal.reason);
            };
            const timeoutToken = setTimeout(()=>{
                options.signal?.removeEventListener("abort", onAbort);
                resolve();
            }, finalDelay);
            if (options.unref) {
                timeoutToken.unref?.();
            }
            options.signal?.addEventListener("abort", onAbort, {
                once: true
            });
        });
    }
    options.signal?.throwIfAborted();
    return true;
}
async function pRetry(input, options = {}) {
    options = {
        ...options
    };
    validateRetries(options.retries);
    if (Object.hasOwn(options, "forever")) {
        throw new Error("The `forever` option is no longer supported. For many use-cases, you can set `retries: Infinity` instead.");
    }
    options.retries ??= 10;
    options.factor ??= 2;
    options.minTimeout ??= 1000;
    options.maxTimeout ??= Number.POSITIVE_INFINITY;
    options.maxRetryTime ??= Number.POSITIVE_INFINITY;
    options.randomize ??= false;
    options.onFailedAttempt ??= ()=>{};
    options.shouldRetry ??= ()=>true;
    options.shouldConsumeRetry ??= ()=>true;
    // Validate numeric options and normalize edge cases
    validateNumberOption("factor", options.factor, {
        min: 0,
        allowInfinity: false
    });
    validateNumberOption("minTimeout", options.minTimeout, {
        min: 0,
        allowInfinity: false
    });
    validateNumberOption("maxTimeout", options.maxTimeout, {
        min: 0,
        allowInfinity: true
    });
    validateNumberOption("maxRetryTime", options.maxRetryTime, {
        min: 0,
        allowInfinity: true
    });
    // Treat non-positive factor as 1 to avoid zero backoff or negative behavior
    if (!(options.factor > 0)) {
        options.factor = 1;
    }
    options.signal?.throwIfAborted();
    let attemptNumber = 0;
    let retriesConsumed = 0;
    const startTime = performance.now();
    while(Number.isFinite(options.retries) ? retriesConsumed <= options.retries : true){
        attemptNumber++;
        try {
            options.signal?.throwIfAborted();
            const result = await input(attemptNumber);
            options.signal?.throwIfAborted();
            return result;
        } catch (error) {
            if (await onAttemptFailure({
                error,
                attemptNumber,
                retriesConsumed,
                startTime,
                options
            })) {
                retriesConsumed++;
            }
        }
    }
    // Should not reach here, but in case it does, throw an error
    throw new Error("Retry attempts exhausted without throwing an error.");
}
function makeRetriable(function_, options) {
    return function(...arguments_) {
        return pRetry(()=>function_.apply(this, arguments_), options);
    };
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/p-queue.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "PQueue",
    ()=>PQueue
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$p$2d$queue$40$6$2e$6$2e$2$2f$node_modules$2f$p$2d$queue$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/p-queue@6.6.2/node_modules/p-queue/dist/index.js [app-route] (ecmascript)");
;
const PQueue = "default" in __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$p$2d$queue$40$6$2e$6$2e$2$2f$node_modules$2f$p$2d$queue$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"] ? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$p$2d$queue$40$6$2e$6$2e$2$2f$node_modules$2f$p$2d$queue$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"].default : __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$p$2d$queue$40$6$2e$6$2e$2$2f$node_modules$2f$p$2d$queue$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"];
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/async_caller.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "AsyncCaller",
    ()=>AsyncCaller
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$p$2d$retry$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/p-retry/index.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$p$2d$queue$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/p-queue.js [app-route] (ecmascript)");
;
;
const STATUS_RETRYABLE = [
    408,
    425,
    429,
    500,
    502,
    503,
    504
];
class AsyncCaller {
    constructor(params){
        Object.defineProperty(this, "maxConcurrency", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "maxRetries", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "maxQueueSizeBytes", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "queue", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "onFailedResponseHook", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "queueSizeBytes", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 0
        });
        this.maxConcurrency = params.maxConcurrency ?? Infinity;
        this.maxRetries = params.maxRetries ?? 6;
        this.maxQueueSizeBytes = params.maxQueueSizeBytes;
        this.queue = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$p$2d$queue$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["PQueue"]({
            concurrency: this.maxConcurrency
        });
        this.onFailedResponseHook = params?.onFailedResponseHook;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    call(callable, ...args) {
        return this.callWithOptions({}, callable, ...args);
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    callWithOptions(options, callable, ...args) {
        const sizeBytes = options.sizeBytes ?? 0;
        // Check if adding this call would exceed the byte size limit
        if (this.maxQueueSizeBytes !== undefined && sizeBytes > 0 && this.queueSizeBytes + sizeBytes > this.maxQueueSizeBytes) {
            return Promise.reject(new Error(`Queue size limit (${this.maxQueueSizeBytes} bytes) exceeded. ` + `Current queue size: ${this.queueSizeBytes} bytes, attempted addition: ${sizeBytes} bytes.`));
        }
        // Add to queue size tracking
        if (sizeBytes > 0) {
            this.queueSizeBytes += sizeBytes;
        }
        const onFailedResponseHook = this.onFailedResponseHook;
        let promise = this.queue.add(()=>(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$p$2d$retry$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["default"])(()=>callable(...args).catch((error)=>{
                    // eslint-disable-next-line no-instanceof/no-instanceof
                    if (error instanceof Error) {
                        throw error;
                    } else {
                        throw new Error(error);
                    }
                }), {
                async onFailedAttempt ({ error }) {
                    // Rethrow the value if it's not an object
                    if (typeof error !== "object" || error == null) throw error;
                    const errorMessage = "message" in error && typeof error.message === "string" ? error.message : undefined;
                    if (errorMessage?.startsWith("Cancel") || errorMessage?.startsWith("TimeoutError") || errorMessage?.startsWith("AbortError")) {
                        throw error;
                    }
                    if ("name" in error && error.name === "TimeoutError") {
                        throw error;
                    }
                    if ("code" in error && error.code === "ECONNABORTED") {
                        throw error;
                    }
                    const response = "response" in error ? error.response : undefined;
                    if (onFailedResponseHook) {
                        const handled = await onFailedResponseHook(response);
                        if (handled) return;
                    }
                    const status = response?.status ?? ("status" in error ? error.status : undefined);
                    if (status != null && (typeof status === "number" || typeof status === "string") && !STATUS_RETRYABLE.includes(+status)) {
                        throw error;
                    }
                },
                retries: this.maxRetries,
                randomize: true
            }), {
            throwOnTimeout: true
        });
        // Decrement queue size when the call completes (success or failure)
        if (sizeBytes > 0) {
            promise = promise.finally(()=>{
                this.queueSizeBytes -= sizeBytes;
            });
        }
        // Handle signal cancellation
        if (options.signal) {
            return Promise.race([
                promise,
                new Promise((_, reject)=>{
                    options.signal?.addEventListener("abort", ()=>{
                        reject(new Error("AbortError"));
                    });
                })
            ]);
        }
        return promise;
    }
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/messages.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "convertLangChainMessageToExample",
    ()=>convertLangChainMessageToExample,
    "isLangChainMessage",
    ()=>isLangChainMessage
]);
function isLangChainMessage(// eslint-disable-next-line @typescript-eslint/no-explicit-any
message) {
    return typeof message?._getType === "function";
}
function convertLangChainMessageToExample(message) {
    const converted = {
        type: message._getType(),
        data: {
            content: message.content
        }
    };
    // Check for presence of keys in additional_kwargs
    if (message?.additional_kwargs && Object.keys(message.additional_kwargs).length > 0) {
        converted.data.additional_kwargs = {
            ...message.additional_kwargs
        };
    }
    return converted;
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/error.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

/**
 * Get the error message for an invalid prompt identifier.
 * Used consistently across the codebase when parsing prompt identifiers fails.
 *
 * @param identifier - The invalid identifier that was provided
 * @returns A formatted error message explaining the valid formats
 */ __turbopack_context__.s([
    "ConflictingEndpointsError",
    ()=>ConflictingEndpointsError,
    "LangSmithConflictError",
    ()=>LangSmithConflictError,
    "LangSmithNotFoundError",
    ()=>LangSmithNotFoundError,
    "getInvalidPromptIdentifierMsg",
    ()=>getInvalidPromptIdentifierMsg,
    "isConflictingEndpointsError",
    ()=>isConflictingEndpointsError,
    "isLangSmithConflictError",
    ()=>isLangSmithConflictError,
    "isLangSmithNotFoundError",
    ()=>isLangSmithNotFoundError,
    "printErrorStackTrace",
    ()=>printErrorStackTrace,
    "raiseForStatus",
    ()=>raiseForStatus
]);
function getInvalidPromptIdentifierMsg(identifier) {
    return `Invalid prompt identifier format: "${identifier}". ` + `Expected one of:\n` + `  - "prompt-name" (for private prompts)\n` + `  - "owner/prompt-name" (for prompts with explicit owner)\n` + `  - "prompt-name:commit-hash" (with commit reference)\n` + `  - "owner/prompt-name:commit-hash" (with owner and commit)`;
}
function getErrorStackTrace(e) {
    if (typeof e !== "object" || e == null) return undefined;
    if (!("stack" in e) || typeof e.stack !== "string") return undefined;
    let stack = e.stack;
    const prevLine = `${e}`;
    if (stack.startsWith(prevLine)) {
        stack = stack.slice(prevLine.length);
    }
    if (stack.startsWith("\n")) {
        stack = stack.slice(1);
    }
    return stack;
}
function printErrorStackTrace(e) {
    const stack = getErrorStackTrace(e);
    if (stack == null) return;
    console.error(stack);
}
class LangSmithConflictError extends Error {
    constructor(message){
        super(message);
        Object.defineProperty(this, "status", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        this.name = "LangSmithConflictError";
        this.status = 409;
    }
}
class LangSmithNotFoundError extends Error {
    constructor(message){
        super(message);
        Object.defineProperty(this, "status", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        this.name = "LangSmithNotFoundError";
        this.status = 404;
    }
}
function isLangSmithNotFoundError(error) {
    return error != null && typeof error === "object" && "name" in error && error?.name === "LangSmithNotFoundError";
}
function isLangSmithConflictError(error) {
    return error != null && typeof error === "object" && "name" in error && error?.name === "LangSmithConflictError";
}
async function raiseForStatus(response, context, consumeOnSuccess) {
    let errorBody;
    if (response.ok) {
        // consume the response body to release the connection
        // https://undici.nodejs.org/#/?id=garbage-collection
        if (consumeOnSuccess) {
            errorBody = await response.text();
        }
        return;
    }
    if (response.status === 403) {
        try {
            const errorData = await response.json();
            const errorCode = errorData?.error;
            if (errorCode === "org_scoped_key_requires_workspace") {
                errorBody = "This API key is org-scoped and requires workspace specification. " + "Please provide 'workspaceId' parameter, " + "or set LANGSMITH_WORKSPACE_ID environment variable.";
            }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (_e) {
            const errorWithStatus = new Error(`${response.status} ${response.statusText}`);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            errorWithStatus.status = response?.status;
            throw errorWithStatus;
        }
    }
    if (errorBody === undefined) {
        try {
            errorBody = await response.text();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (_e) {
            errorBody = "";
        }
    }
    const fullMessage = `Failed to ${context}. Received status [${response.status}]: ${response.statusText}. Message: ${errorBody}`;
    if (response.status === 404) {
        throw new LangSmithNotFoundError(fullMessage);
    }
    if (response.status === 409) {
        throw new LangSmithConflictError(fullMessage);
    }
    const err = new Error(fullMessage);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    err.status = response.status;
    throw err;
}
const ERR_CONFLICTING_ENDPOINTS = "ERR_CONFLICTING_ENDPOINTS";
class ConflictingEndpointsError extends Error {
    constructor(){
        super("You cannot provide both LANGSMITH_ENDPOINT / LANGCHAIN_ENDPOINT " + "and LANGSMITH_RUNS_ENDPOINTS.");
        Object.defineProperty(this, "code", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: ERR_CONFLICTING_ENDPOINTS
        });
        this.name = "ConflictingEndpointsError"; // helpful in logs
    }
}
function isConflictingEndpointsError(err) {
    return typeof err === "object" && err !== null && err.code === ERR_CONFLICTING_ENDPOINTS;
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/prompts.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "parseHubIdentifier",
    ()=>parseHubIdentifier
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/error.js [app-route] (ecmascript)");
;
function parseHubIdentifier(identifier) {
    if (!identifier || identifier.split("/").length > 2 || identifier.startsWith("/") || identifier.endsWith("/") || identifier.split(":").length > 2) {
        throw new Error((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getInvalidPromptIdentifierMsg"])(identifier));
    }
    const [ownerNamePart, commitPart] = identifier.split(":");
    const commit = commitPart || "latest";
    if (ownerNamePart.includes("/")) {
        const [owner, name] = ownerNamePart.split("/", 2);
        if (!owner || !name) {
            throw new Error((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getInvalidPromptIdentifierMsg"])(identifier));
        }
        return [
            owner,
            name,
            commit
        ];
    } else {
        if (!ownerNamePart) {
            throw new Error((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getInvalidPromptIdentifierMsg"])(identifier));
        }
        return [
            "-",
            ownerNamePart,
            commit
        ];
    }
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/profiles.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "DEFAULT_API_URL",
    ()=>DEFAULT_API_URL,
    "ProfileAuth",
    ()=>ProfileAuth,
    "hasValue",
    ()=>hasValue,
    "loadProfileClientConfig",
    ()=>loadProfileClientConfig
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/env.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/fs.js [app-route] (ecmascript)");
;
;
const DEFAULT_API_URL = "https://api.smith.langchain.com";
const OAUTH_CLIENT_ID = "langsmith-cli";
const TOKEN_REFRESH_LEEWAY_MS = 60_000;
const TOKEN_REFRESH_TIMEOUT_MS = 10_000;
function isBrowserLikeRuntime() {
    const env = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getEnv"])();
    return env === "browser" || env === "webworker";
}
function getProfileConfigPath() {
    const explicitPath = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getEnvironmentVariable"])("LANGSMITH_CONFIG_FILE");
    if (explicitPath) {
        return explicitPath;
    }
    const home = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getEnvironmentVariable"])("HOME") ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getEnvironmentVariable"])("USERPROFILE");
    if (!home) {
        return undefined;
    }
    return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["path"].join(home, ".langsmith", "config.json");
}
function resolveProfileName(config) {
    const envProfile = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getEnvironmentVariable"])("LANGSMITH_PROFILE");
    if (envProfile) {
        return envProfile;
    }
    if (config.current_profile) {
        return config.current_profile;
    }
    if (config.profiles?.default) {
        return "default";
    }
    return undefined;
}
function loadProfileState() {
    if (isBrowserLikeRuntime()) {
        return undefined;
    }
    const configPath = getProfileConfigPath();
    if (!configPath || !__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["existsSync"](configPath)) {
        return undefined;
    }
    try {
        const config = JSON.parse(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["readFileSync"](configPath));
        const profileName = resolveProfileName(config);
        const profile = profileName ? config.profiles?.[profileName] : undefined;
        if (!profileName || !profile) {
            return undefined;
        }
        return {
            configPath,
            config,
            profileName,
            profile
        };
    } catch  {
        return undefined;
    }
}
function hasValue(value) {
    return value !== undefined && value !== null && value.trim() !== "";
}
function trimConfigValue(value) {
    return value?.trim().replace(/^["']|["']$/g, "");
}
function shouldRefreshProfileToken(profile) {
    const oauth = profile.oauth;
    if (!oauth?.refresh_token) {
        return false;
    }
    if (!oauth.access_token) {
        return true;
    }
    if (!oauth.expires_at) {
        return false;
    }
    const expiresAt = Date.parse(oauth.expires_at);
    if (Number.isNaN(expiresAt)) {
        return false;
    }
    return expiresAt <= Date.now() + TOKEN_REFRESH_LEEWAY_MS;
}
function normalizeConfigUrl(apiUrl) {
    let normalized = apiUrl;
    while(normalized.endsWith("/")){
        normalized = normalized.slice(0, -1);
    }
    const apiV1Suffix = "/api/v1";
    return normalized.endsWith(apiV1Suffix) ? normalized.slice(0, -apiV1Suffix.length) : normalized;
}
function applyTokenResponse(profile, token) {
    profile.oauth ??= {};
    if (token.access_token) {
        profile.oauth.access_token = token.access_token;
    }
    if (token.refresh_token) {
        profile.oauth.refresh_token = token.refresh_token;
    }
    if (typeof token.expires_in === "number" && token.expires_in > 0) {
        profile.oauth.expires_at = new Date(Date.now() + token.expires_in * 1000).toISOString();
    }
}
function getAbortReason(signal) {
    return signal.reason ?? new Error("The operation was aborted.");
}
async function waitForAbortSignal(promise, signal) {
    if (!signal) {
        return promise;
    }
    if (signal.aborted) {
        throw getAbortReason(signal);
    }
    let cleanup;
    const abortPromise = new Promise((_, reject)=>{
        const onAbort = ()=>{
            reject(getAbortReason(signal));
        };
        signal.addEventListener("abort", onAbort, {
            once: true
        });
        cleanup = ()=>{
            signal.removeEventListener("abort", onAbort);
        };
    });
    try {
        return await Promise.race([
            promise,
            abortPromise
        ]);
    } finally{
        cleanup?.();
    }
}
function loadProfileClientConfig() {
    const state = loadProfileState();
    const profile = state?.profile;
    if (!state || !profile) {
        return {};
    }
    const apiKey = trimConfigValue(profile.api_key);
    const oauthAccessToken = trimConfigValue(profile.oauth?.access_token);
    const oauthRefreshToken = trimConfigValue(profile.oauth?.refresh_token);
    return {
        apiUrl: profile.api_url,
        apiKey,
        workspaceId: profile.workspace_id,
        oauthAccessToken,
        oauthRefreshToken,
        profileAuth: apiKey || oauthAccessToken || oauthRefreshToken ? new ProfileAuth(state) : undefined
    };
}
class ProfileAuth {
    constructor(state){
        Object.defineProperty(this, "state", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: state
        });
        Object.defineProperty(this, "refreshPromise", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "managedAuthorizationValue", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        this.rememberProfileAuthHeader(this.currentAuthHeader());
    }
    currentAuthHeader() {
        const header = currentAuthHeaderFromProfile(this.state.profile);
        this.rememberProfileAuthHeader(header);
        return header;
    }
    async getAuthHeader(fetchImplementation, signal) {
        if (shouldRefreshProfileToken(this.state.profile)) {
            if (!this.refreshPromise) {
                this.refreshPromise = this.refreshOAuthToken(fetchImplementation).finally(()=>{
                    this.refreshPromise = undefined;
                });
            }
            await waitForAbortSignal(this.refreshPromise, signal);
        }
        const header = authHeaderFromProfile(this.state.profile);
        this.rememberProfileAuthHeader(header);
        return header;
    }
    isProfileAuthorizationHeader(value) {
        return value === this.managedAuthorizationValue;
    }
    async refreshOAuthToken(fetchImplementation) {
        const refreshToken = this.state.profile.oauth?.refresh_token;
        if (!refreshToken) {
            return;
        }
        const refreshApiUrl = trimConfigValue(this.state.profile.api_url) ?? DEFAULT_API_URL;
        try {
            const body = new URLSearchParams({
                grant_type: "refresh_token",
                client_id: OAUTH_CLIENT_ID,
                refresh_token: refreshToken
            });
            const response = await fetchImplementation(`${normalizeConfigUrl(refreshApiUrl)}/oauth/token`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body: body.toString(),
                signal: AbortSignal.timeout(TOKEN_REFRESH_TIMEOUT_MS)
            });
            if (!response.ok) {
                return;
            }
            const token = await response.json();
            if (!token.access_token) {
                return;
            }
            applyTokenResponse(this.state.profile, token);
            this.state.config.profiles ??= {};
            this.state.config.profiles[this.state.profileName] = this.state.profile;
            await __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["writeFileAtomic"](this.state.configPath, `${JSON.stringify(this.state.config, null, 2)}\n`);
        } catch  {
            return;
        }
    }
    rememberProfileAuthHeader(header) {
        this.managedAuthorizationValue = header?.name === "Authorization" ? header.value : undefined;
    }
}
function currentAuthHeaderFromProfile(profile) {
    const oauthAccessToken = trimConfigValue(profile.oauth?.access_token);
    if (oauthAccessToken) {
        return {
            name: "Authorization",
            value: `Bearer ${oauthAccessToken}`
        };
    }
    if (trimConfigValue(profile.oauth?.refresh_token)) {
        return undefined;
    }
    return authHeaderFromProfile(profile);
}
function authHeaderFromProfile(profile) {
    const oauthAccessToken = trimConfigValue(profile.oauth?.access_token);
    if (oauthAccessToken) {
        return {
            name: "Authorization",
            value: `Bearer ${oauthAccessToken}`
        };
    }
    const apiKey = trimConfigValue(profile.api_key);
    if (apiKey) {
        return {
            name: "x-api-key",
            value: apiKey
        };
    }
    return undefined;
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/fast-safe-stringify/index.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "estimateSerializedSize",
    ()=>estimateSerializedSize,
    "serialize",
    ()=>serialize
]);
/* eslint-disable */ // @ts-nocheck
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/env.js [app-route] (ecmascript)");
;
var LIMIT_REPLACE_NODE = "[...]";
var CIRCULAR_REPLACE_NODE = {
    result: "[Circular]"
};
var arr = [];
var replacerStack = [];
const encoder = new TextEncoder();
function defaultOptions() {
    return {
        depthLimit: Number.MAX_SAFE_INTEGER,
        edgesLimit: Number.MAX_SAFE_INTEGER
    };
}
function encodeString(str) {
    return encoder.encode(str);
}
// Shared function to handle well-known types
function serializeWellKnownTypes(val) {
    if (val && typeof val === "object" && val !== null) {
        if (val instanceof Map) {
            return Object.fromEntries(val);
        } else if (val instanceof Set) {
            return Array.from(val);
        } else if (val instanceof Date) {
            return val.toISOString();
        } else if (val instanceof RegExp) {
            return val.toString();
        } else if (val instanceof Error) {
            return {
                name: val.name,
                message: val.message
            };
        }
    } else if (typeof val === "bigint") {
        return val.toString();
    }
    return val;
}
// Default replacer function to handle well-known types
function createDefaultReplacer(userReplacer) {
    return function(key, val) {
        // Apply user replacer first if provided
        if (userReplacer) {
            const userResult = userReplacer.call(this, key, val);
            // If user replacer returned undefined, fall back to our serialization
            if (userResult !== undefined) {
                return userResult;
            }
        }
        // Fall back to our well-known type handling
        return serializeWellKnownTypes(val);
    };
}
function estimateSerializedSize(value) {
    try {
        // Ancestor set for cycle detection. An object is only treated as
        // circular if it appears on the current recursion path, not merely
        // if it has been seen before elsewhere in the graph.
        const ancestors = new Set();
        let maxStringLen = 0;
        // In Node / Bun, Buffer.byteLength is a fast native way to get UTF-8
        // byte length without allocating an encoded copy. In other runtimes
        // we fall back to code-unit length (a small under-estimate for
        // non-ASCII text, which is acceptable for soft limits).
        const byteLen = typeof Buffer !== "undefined" && typeof Buffer.byteLength === "function" ? (s)=>Buffer.byteLength(s, "utf8") : (s)=>s.length;
        function estimateString(s) {
            // +2 for the surrounding quotes. Escape expansion is not counted.
            const n = byteLen(s);
            if (n > maxStringLen) maxStringLen = n;
            return n + 2;
        }
        // Size of a byte sequence when rendered as a JSON array of decimal
        // numbers: "[b0,b1,b2,...]". Each byte averages ~3.5 chars (value 0-9
        // => 1 char, 10-99 => 2 chars, 100-255 => 3 chars; weighted mean over
        // a uniform distribution is ~2.81, plus one comma per element except
        // the last). Round up to 4 bytes/element for a small safety margin.
        function estimateByteArrayJson(byteLength) {
            if (byteLength === 0) return 2; // "[]"
            return 2 + byteLength * 4;
        }
        // Returns true for values that JSON.stringify drops when they appear
        // as an object property (as opposed to an array element, where they
        // become "null").
        function isDropped(v) {
            return v === undefined || typeof v === "function" || typeof v === "symbol";
        }
        // In arrays, undefined / function / symbol become "null" (4 bytes).
        function estimateInArray(v) {
            if (v === undefined || typeof v === "function" || typeof v === "symbol") {
                return 4;
            }
            return estimate(v);
        }
        function estimate(val) {
            if (val === null) return 4; // "null"
            if (val === undefined) return 0; // top-level or property context; array handled separately
            const t = typeof val;
            if (t === "boolean") return 5; // "true" / "false" upper bound
            if (t === "number") {
                if (!Number.isFinite(val)) return 4; // "null"
                // Convert to string to get exact length. This is cheap for numbers
                // (V8 caches small-number strings) and makes the estimate far
                // tighter for common cases like integer arrays.
                return val.toString().length;
            }
            if (t === "bigint") {
                // Our replacer renders BigInt via .toString(), then JSON.stringify
                // quotes it.
                return val.toString().length + 2;
            }
            if (t === "string") return estimateString(val);
            if (t === "function" || t === "symbol") return 0;
            // Objects from here on.
            const obj = val;
            // Well-known types handled by our replacer.
            if (obj instanceof Date) return 26; // "2024-01-01T00:00:00.000Z"
            if (obj instanceof RegExp) return byteLen(obj.toString()) + 2;
            if (obj instanceof Error) {
                const name = obj.name ?? "";
                const message = obj.message ?? "";
                // {"name":"...","message":"..."}
                return 22 + byteLen(name) + byteLen(message);
            }
            // Binary data types. These commonly appear in LLM payloads (images,
            // audio) and their JSON representations vary widely.
            if (typeof Buffer !== "undefined" && obj instanceof Buffer) {
                // { "type": "Buffer", "data": [0, 1, 2, ...] }
                return 28 + estimateByteArrayJson(obj.byteLength);
            }
            if (ArrayBuffer.isView(obj)) {
                if (obj instanceof DataView) {
                    // DataView has no enumerable own properties; serializes as "{}".
                    return 2;
                }
                // Typed arrays serialize as {"0":v0,"1":v1,...} (keyed objects),
                // which is much larger than a plain array would be. Per element
                // cost: digits for index + digits for value + ":" + "," + quotes.
                const len = obj.length ?? 0;
                const isFloat = obj instanceof Float32Array || obj instanceof Float64Array;
                // Index digits grow with len; worst-case per element:
                //   "NNN":V,   where NNN = log10(len) digits and V depends on type.
                // Loose but safe bounds: integer views ~12 chars/element, float
                // views ~30 chars/element (Float32 ToString can be up to ~17 chars).
                const perElement = isFloat ? 30 : 12;
                return 2 + len * perElement;
            }
            if (obj instanceof ArrayBuffer) {
                // Plain ArrayBuffer has no enumerable properties; serializes as "{}".
                return 2;
            }
            if (ancestors.has(obj)) {
                // Cycle: our decirc fallback replaces with { result: "[Circular]" }.
                return 24;
            }
            // Custom toJSON (Decimal.js, Moment, Luxon, Mongoose docs, etc.).
            // This runs after explicit built-in / binary cases above so known
            // types (for example Buffer) use their dedicated fast-path sizing
            // logic instead of duck-typing through toJSON().
            if (typeof obj.toJSON === "function") {
                let projected;
                try {
                    projected = obj.toJSON("");
                } catch  {
                    // If toJSON throws, JSON.stringify would also throw and our
                    // serializer would emit "[Unserializable]" (~16 bytes).
                    return 16;
                }
                ancestors.add(obj);
                const size = estimate(projected);
                ancestors.delete(obj);
                return size;
            }
            ancestors.add(obj);
            let size;
            if (Array.isArray(obj)) {
                size = 2; // []
                const len = obj.length;
                for(let i = 0; i < len; i++){
                    size += estimateInArray(obj[i]);
                    if (i < len - 1) size += 1; // comma
                }
            } else if (obj instanceof Map) {
                // Rendered as { k: v, ... } via Object.fromEntries.
                size = 2;
                let emitted = 0;
                for (const [k, v] of obj){
                    if (isDropped(v)) continue;
                    if (emitted > 0) size += 1; // comma
                    const keyStr = typeof k === "string" ? k : String(k);
                    size += byteLen(keyStr) + 3; // "key":
                    size += estimate(v);
                    emitted++;
                }
            } else if (obj instanceof Set) {
                // Rendered as [v, ...] via Array.from.
                size = 2;
                let emitted = 0;
                for (const v of obj){
                    if (emitted > 0) size += 1; // comma
                    size += estimateInArray(v);
                    emitted++;
                }
            } else {
                size = 2; // {}
                let emitted = 0;
                // Object.keys only returns own enumerable string keys, matching
                // JSON.stringify.
                const keys = Object.keys(obj);
                for(let i = 0; i < keys.length; i++){
                    const key = keys[i];
                    const v = obj[key];
                    if (isDropped(v)) continue;
                    if (emitted > 0) size += 1; // comma
                    size += byteLen(key) + 3; // "key":
                    size += estimate(v);
                    emitted++;
                }
            }
            ancestors.delete(obj);
            return size;
        }
        const size = estimate(value);
        return {
            size,
            maxStringLen
        };
    } catch  {
        // If the estimator itself hits an unexpected edge case, fall back to the
        // exact serialized size. This preserves correctness of queue-size
        // accounting at the cost of a slower hot path for that one payload.
        // We cannot cheaply recover maxStringLen here, so report 0: the worker
        // gate will then fall back to sync serialization, which is safe.
        return {
            size: serialize(value).length,
            maxStringLen: 0
        };
    }
}
function serialize(obj, errorContext, replacer, spacer, options) {
    try {
        const str = JSON.stringify(obj, createDefaultReplacer(replacer), spacer);
        return encodeString(str);
    } catch (e) {
        // Fall back to more complex stringify if circular reference
        if (!e.message?.includes("Converting circular structure to JSON")) {
            console.warn(`[WARNING]: LangSmith received unserializable value.${errorContext ? `\nContext: ${errorContext}` : ""}`);
            return encodeString("[Unserializable]");
        }
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("SUPPRESS_CIRCULAR_JSON_WARNINGS") !== "true" && console.warn(`[WARNING]: LangSmith received circular JSON. This will decrease tracer performance. ${errorContext ? `\nContext: ${errorContext}` : ""}`);
        if (typeof options === "undefined") {
            options = defaultOptions();
        }
        decirc(obj, "", 0, [], undefined, 0, options);
        let res;
        try {
            if (replacerStack.length === 0) {
                res = JSON.stringify(obj, replacer, spacer);
            } else {
                res = JSON.stringify(obj, replaceGetterValues(replacer), spacer);
            }
        } catch (_) {
            return encodeString("[unable to serialize, circular reference is too complex to analyze]");
        } finally{
            while(arr.length !== 0){
                const part = arr.pop();
                if (part.length === 4) {
                    Object.defineProperty(part[0], part[1], part[3]);
                } else {
                    part[0][part[1]] = part[2];
                }
            }
        }
        return encodeString(res);
    }
}
function setReplace(replace, val, k, parent) {
    var propertyDescriptor = Object.getOwnPropertyDescriptor(parent, k);
    if (propertyDescriptor.get !== undefined) {
        if (propertyDescriptor.configurable) {
            Object.defineProperty(parent, k, {
                value: replace
            });
            arr.push([
                parent,
                k,
                val,
                propertyDescriptor
            ]);
        } else {
            replacerStack.push([
                val,
                k,
                replace
            ]);
        }
    } else {
        parent[k] = replace;
        arr.push([
            parent,
            k,
            val
        ]);
    }
}
function decirc(val, k, edgeIndex, stack, parent, depth, options) {
    depth += 1;
    var i;
    if (typeof val === "object" && val !== null) {
        for(i = 0; i < stack.length; i++){
            if (stack[i] === val) {
                setReplace(CIRCULAR_REPLACE_NODE, val, k, parent);
                return;
            }
        }
        if (typeof options.depthLimit !== "undefined" && depth > options.depthLimit) {
            setReplace(LIMIT_REPLACE_NODE, val, k, parent);
            return;
        }
        if (typeof options.edgesLimit !== "undefined" && edgeIndex + 1 > options.edgesLimit) {
            setReplace(LIMIT_REPLACE_NODE, val, k, parent);
            return;
        }
        stack.push(val);
        // Optimize for Arrays. Big arrays could kill the performance otherwise!
        if (Array.isArray(val)) {
            for(i = 0; i < val.length; i++){
                decirc(val[i], i, i, stack, val, depth, options);
            }
        } else {
            // Handle well-known types before Object.keys iteration
            val = serializeWellKnownTypes(val);
            var keys = Object.keys(val);
            for(i = 0; i < keys.length; i++){
                var key = keys[i];
                decirc(val[key], key, i, stack, val, depth, options);
            }
        }
        stack.pop();
    }
}
// Stable-stringify
function compareFunction(a, b) {
    if (a < b) {
        return -1;
    }
    if (a > b) {
        return 1;
    }
    return 0;
}
function deterministicStringify(obj, replacer, spacer, options) {
    if (typeof options === "undefined") {
        options = defaultOptions();
    }
    var tmp = deterministicDecirc(obj, "", 0, [], undefined, 0, options) || obj;
    var res;
    try {
        if (replacerStack.length === 0) {
            res = JSON.stringify(tmp, replacer, spacer);
        } else {
            res = JSON.stringify(tmp, replaceGetterValues(replacer), spacer);
        }
    } catch (_) {
        return JSON.stringify("[unable to serialize, circular reference is too complex to analyze]");
    } finally{
        // Ensure that we restore the object as it was.
        while(arr.length !== 0){
            var part = arr.pop();
            if (part.length === 4) {
                Object.defineProperty(part[0], part[1], part[3]);
            } else {
                part[0][part[1]] = part[2];
            }
        }
    }
    return res;
}
function deterministicDecirc(val, k, edgeIndex, stack, parent, depth, options) {
    depth += 1;
    var i;
    if (typeof val === "object" && val !== null) {
        for(i = 0; i < stack.length; i++){
            if (stack[i] === val) {
                setReplace(CIRCULAR_REPLACE_NODE, val, k, parent);
                return;
            }
        }
        try {
            if (typeof val.toJSON === "function") {
                return;
            }
        } catch (_) {
            return;
        }
        if (typeof options.depthLimit !== "undefined" && depth > options.depthLimit) {
            setReplace(LIMIT_REPLACE_NODE, val, k, parent);
            return;
        }
        if (typeof options.edgesLimit !== "undefined" && edgeIndex + 1 > options.edgesLimit) {
            setReplace(LIMIT_REPLACE_NODE, val, k, parent);
            return;
        }
        stack.push(val);
        // Optimize for Arrays. Big arrays could kill the performance otherwise!
        if (Array.isArray(val)) {
            for(i = 0; i < val.length; i++){
                deterministicDecirc(val[i], i, i, stack, val, depth, options);
            }
        } else {
            // Handle well-known types before Object.keys iteration
            val = serializeWellKnownTypes(val);
            // Create a temporary object in the required way
            var tmp = {};
            var keys = Object.keys(val).sort(compareFunction);
            for(i = 0; i < keys.length; i++){
                var key = keys[i];
                deterministicDecirc(val[key], key, i, stack, val, depth, options);
                tmp[key] = val[key];
            }
            if (typeof parent !== "undefined") {
                arr.push([
                    parent,
                    k,
                    val
                ]);
                parent[k] = tmp;
            } else {
                return tmp;
            }
        }
        stack.pop();
    }
}
// wraps replacer function to handle values we couldn't replace
// and mark them as replaced value
function replaceGetterValues(replacer) {
    replacer = typeof replacer !== "undefined" ? replacer : function(k, v) {
        return v;
    };
    return function(key, val) {
        if (replacerStack.length > 0) {
            for(var i = 0; i < replacerStack.length; i++){
                var part = replacerStack[i];
                if (part[1] === key && part[0] === val) {
                    val = part[2];
                    replacerStack.splice(i, 1);
                    break;
                }
            }
        }
        return replacer.call(this, key, val);
    };
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/worker_threads.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "WORKER_THREADS_AVAILABLE",
    ()=>WORKER_THREADS_AVAILABLE,
    "Worker",
    ()=>Worker
]);
/**
 * worker_threads abstraction (Node.js version).
 *
 * This file is swapped with worker_threads.browser.ts for browser / edge
 * builds via the package.json `browser` field. Node gets the real module;
 * browsers get a stub that signals unavailability.
 *
 * Only the surface actually used by SerializeWorker is re-exported.
 */ // eslint-disable-next-line import/no-unresolved
var __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$worker_threads__$5b$external$5d$__$28$node$3a$worker_threads$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/node:worker_threads [external] (node:worker_threads, cjs)");
;
const Worker = __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$worker_threads__$5b$external$5d$__$28$node$3a$worker_threads$2c$__cjs$29$__["Worker"];
const WORKER_THREADS_AVAILABLE = true;
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/serialize_worker.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "SerializeWorker",
    ()=>SerializeWorker,
    "getSharedSerializeWorker",
    ()=>getSharedSerializeWorker,
    "hasLargeString",
    ()=>hasLargeString
]);
/**
 * Off-thread serialization using Node worker_threads.
 *
 * Falls back silently to synchronous serialize() when:
 *   - worker_threads is unavailable (browsers, Deno, Bun without compat,
 *     Cloudflare Workers, Vercel Edge, React Native)
 *   - the worker cannot be constructed (bundler/runtime constraints)
 *   - DataCloneError is thrown for a payload containing non-cloneable
 *     values (functions, class instances with non-cloneable state, etc.)
 *   - the worker crashes or throws
 *
 * Protocol:
 *   main -> worker: { id, op, payload }
 *     op = "serialize" -> worker returns bytes as a transferable ArrayBuffer
 *   worker -> main: { id, bytes?: ArrayBuffer, error?: string }
 *
 * The worker source is inlined as a string so the library bundles cleanly
 * under webpack/esbuild/ncc without requiring a separate asset file.
 */ var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$worker_threads$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/worker_threads.js [app-route] (ecmascript)");
;
// The worker script: a self-contained mirror of the hot path of
// src/utils/fast-safe-stringify/index.ts#serialize(). We deliberately
// don't import the TS module -- the worker runs as a standalone script.
const WORKER_SOURCE = /* js */ `
const { parentPort } = require("worker_threads");

const CIRCULAR_REPLACE_NODE = { result: "[Circular]" };

function serializeWellKnownTypes(val) {
  if (val && typeof val === "object") {
    if (val instanceof Map) return Object.fromEntries(val);
    if (val instanceof Set) return Array.from(val);
    if (val instanceof Date) return val.toISOString();
    if (val instanceof RegExp) return val.toString();
    if (val instanceof Error) return { name: val.name, message: val.message };
  } else if (typeof val === "bigint") {
    return val.toString();
  }
  return val;
}

function defaultReplacer(_key, val) {
  return serializeWellKnownTypes(val);
}

// Decirculate in-place: replace circular refs with { result: "[Circular]" }
// then restore after stringify. Mirrors fast-safe-stringify's decirc().
const restoreStack = [];
function decirc(val, k, stack, parent) {
  if (typeof val === "object" && val !== null) {
    for (let i = 0; i < stack.length; i++) {
      if (stack[i] === val) {
        const orig = parent[k];
        parent[k] = CIRCULAR_REPLACE_NODE;
        restoreStack.push([parent, k, orig]);
        return;
      }
    }
    stack.push(val);
    if (Array.isArray(val)) {
      for (let i = 0; i < val.length; i++) decirc(val[i], i, stack, val);
    } else {
      const normalized = serializeWellKnownTypes(val);
      // Only recurse into normalized if it's still an object (arrays/objects),
      // else it was replaced with a primitive (e.g. Date -> string).
      if (normalized === val) {
        const keys = Object.keys(val);
        for (let i = 0; i < keys.length; i++) decirc(val[keys[i]], keys[i], stack, val);
      }
    }
    stack.pop();
  }
}

function serialize(obj) {
  try {
    return JSON.stringify(obj, defaultReplacer);
  } catch (e) {
    if (!String(e && e.message).includes("Converting circular structure to JSON")) {
      return "[Unserializable]";
    }
    decirc(obj, "", [], { "": obj });
    try {
      return JSON.stringify(obj, defaultReplacer);
    } catch (_) {
      return "[unable to serialize, circular reference is too complex to analyze]";
    } finally {
      while (restoreStack.length) {
        const [p, k, v] = restoreStack.pop();
        p[k] = v;
      }
    }
  }
}

parentPort.on("message", (msg) => {
  const { id, op, payload } = msg;
  try {
    if (op === "serialize") {
      const str = serialize(payload);
      const buf = Buffer.from(str, "utf8");
      // Slice into its own ArrayBuffer so we can transfer without dragging
      // unrelated bytes from any shared pool buffer.
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      parentPort.postMessage({ id, bytes: ab, length: buf.byteLength }, [ab]);
    } else if (op === "ping") {
      parentPort.postMessage({ id });
    } else {
      parentPort.postMessage({ id, error: "unknown op: " + op });
    }
  } catch (e) {
    parentPort.postMessage({ id, error: String((e && e.message) || e) });
  }
});
`;
class SerializeWorker {
    constructor(){
        Object.defineProperty(this, "worker", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: null
        });
        Object.defineProperty(this, "nextId", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 1
        });
        Object.defineProperty(this, "pending", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: new Map()
        });
        Object.defineProperty(this, "disabled", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: false
        });
        Object.defineProperty(this, "startPromise", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: null
        });
    }
    /**
     * Try to construct the worker. Returns false if the runtime can't support
     * it -- in that case callers must fall back to synchronous serialization.
     * Kept async so callers don't have to branch on runtime -- the promise
     * resolves synchronously on the microtask queue when the worker module
     * is available, which is the common Node CJS/ESM path.
     */ async ensureStarted() {
        if (this.disabled) return false;
        if (this.worker !== null) return true;
        if (this.startPromise !== null) return this.startPromise;
        this.startPromise = this._start();
        try {
            return await this.startPromise;
        } finally{
            this.startPromise = null;
        }
    }
    async _start() {
        // In browser / edge builds the `worker_threads` module is swapped with
        // a stub that reports unavailability via the package.json `browser`
        // field. Bail out before touching any Node-only surface.
        if (!__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$worker_threads$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["WORKER_THREADS_AVAILABLE"] || __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$worker_threads$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["Worker"] === null) {
            this.disabled = true;
            return false;
        }
        try {
            const worker = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$worker_threads$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["Worker"](WORKER_SOURCE, {
                eval: true
            });
            worker.on("message", (msg)=>{
                const p = this.pending.get(msg.id);
                if (!p) return;
                this.pending.delete(msg.id);
                if (msg.error) {
                    p.reject(new Error(msg.error));
                } else if (msg.bytes && typeof msg.length === "number") {
                    p.resolve(new Uint8Array(msg.bytes, 0, msg.length));
                } else {
                    p.reject(new Error("worker returned malformed message"));
                }
            });
            worker.on("error", (err)=>{
                // Reject all pending and disable; caller will fall back.
                for (const [, p] of this.pending)p.reject(err);
                this.pending.clear();
                this.disabled = true;
                this.worker = null;
            });
            worker.on("exit", (code)=>{
                // Reject all pending requests regardless of exit code. Even a clean
                // exit (code 0) with in-flight requests means those promises would
                // otherwise hang forever.
                for (const [, p] of this.pending){
                    p.reject(new Error(`worker exited with code ${code}`));
                }
                this.pending.clear();
                this.worker = null;
            });
            // Don't let the worker keep the process alive.
            worker.unref();
            this.worker = worker;
            return true;
        } catch  {
            this.disabled = true;
            return false;
        }
    }
    /**
     * Serialize a payload off-thread. Rejects with DataCloneError (or similar)
     * if the payload contains non-cloneable values -- callers must catch and
     * fall back to synchronous serialize().
     *
     * Resolves with null if the worker subsystem is unavailable entirely,
     * so the caller can fall back without paying try/catch overhead.
     */ async serialize(payload) {
        const ok = await this.ensureStarted();
        if (!ok) return null;
        const id = this.nextId++;
        return new Promise((resolve, reject)=>{
            this.pending.set(id, {
                resolve,
                reject
            });
            try {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                this.worker.postMessage({
                    id,
                    op: "serialize",
                    payload
                });
            } catch (e) {
                // postMessage throws synchronously for DataCloneError, unclonable
                // values, detached buffers, etc.
                this.pending.delete(id);
                reject(e);
            }
        });
    }
    async terminate() {
        if (this.worker) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            await this.worker.terminate();
            this.worker = null;
        }
        for (const [, p] of this.pending){
            p.reject(new Error("worker terminated"));
        }
        this.pending.clear();
    }
}
let sharedWorker = null;
function getSharedSerializeWorker() {
    if (sharedWorker === null) sharedWorker = new SerializeWorker();
    return sharedWorker;
}
/**
 * Minimum string length (in UTF-16 code units) that justifies the overhead
 * of dispatching serialization to a worker thread.
 *
 * Rationale: V8's postMessage / structuredClone fast-paths large strings
 * across isolates by refcounting their underlying storage rather than
 * copying the bytes. This makes worker offload a big win for payloads
 * dominated by a handful of multi-hundred-KB strings (the classic case is
 * base64-encoded images or audio in LLM messages), but a net loss for
 * payloads whose bulk is structural -- thousands of keys, deep nesting,
 * many small strings -- because every object node must still be walked
 * and cloned.
 *
 * 64KB sits comfortably above typical "chunk of agent state" or "long
 * prompt" values (a few KB) and below typical base64 media payloads
 * (hundreds of KB to several MB).
 */ const LARGE_STRING_THRESHOLD = 64 * 1024;
/**
 * Maximum number of nodes to inspect before giving up and assuming the
 * payload is not worth offloading. Prevents the check itself from becoming
 * expensive on pathologically structural payloads (many thousands of small
 * keys / array elements).
 *
 * When the budget is exhausted without finding a large string we return
 * false (do not offload). This is the conservative choice: such payloads
 * are structural by nature and worker offload empirically regresses them.
 */ const NODE_BUDGET = 2048;
function hasLargeString(value, threshold = LARGE_STRING_THRESHOLD, nodeBudget = NODE_BUDGET) {
    if (value === null || typeof value !== "object") {
        return typeof value === "string" && value.length >= threshold;
    }
    const stack = [
        value
    ];
    const seen = new Set();
    let visited = 0;
    while(stack.length > 0){
        if (visited++ >= nodeBudget) return false;
        const cur = stack.pop();
        if (cur === null || cur === undefined) continue;
        const t = typeof cur;
        if (t === "string") {
            if (cur.length >= threshold) return true;
            continue;
        }
        if (t !== "object") continue;
        const obj = cur;
        if (seen.has(obj)) continue;
        seen.add(obj);
        // Skip well-known opaque types -- none of their enumerable own
        // properties produce large strings in practice, and ArrayBuffer views
        // would inflate the node budget if iterated element by element.
        /* eslint-disable no-instanceof/no-instanceof */ if (obj instanceof Date || obj instanceof RegExp || obj instanceof Error || obj instanceof ArrayBuffer || ArrayBuffer.isView(obj)) {
            continue;
        }
        if (Array.isArray(obj)) {
            // Iterate in reverse so the first element is popped first (stable
            // left-to-right discovery order, harmless but nice for predictable
            // short-circuits in tests).
            for(let i = obj.length - 1; i >= 0; i--)stack.push(obj[i]);
            continue;
        }
        if (obj instanceof Map) {
            for (const [, v] of obj)stack.push(v);
            continue;
        }
        if (obj instanceof Set) {
            for (const v of obj)stack.push(v);
            continue;
        }
        /* eslint-enable no-instanceof/no-instanceof */ // Push keys in reverse so they pop in declared order. Combined with
        // the similar reverse-push for arrays above, this makes discovery
        // order a stable depth-first walk in source order -- which matters
        // for predictable short-circuit behavior under a node budget.
        const keys = Object.keys(obj);
        for(let i = keys.length - 1; i >= 0; i--){
            stack.push(obj[keys[i]]);
        }
    }
    return false;
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/client.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "AutoBatchQueue",
    ()=>AutoBatchQueue,
    "Client",
    ()=>Client,
    "DEFAULT_MAX_SIZE_BYTES",
    ()=>DEFAULT_MAX_SIZE_BYTES,
    "DEFAULT_UNCOMPRESSED_BATCH_SIZE_LIMIT_BYTES",
    ()=>DEFAULT_UNCOMPRESSED_BATCH_SIZE_LIMIT_BYTES,
    "mergeRuntimeEnvIntoRun",
    ()=>mergeRuntimeEnvIntoRun
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v4$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__default__as__v4$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v4.js [app-route] (ecmascript) <export default as v4>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v7$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__default__as__v7$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v7.js [app-route] (ecmascript) <export default as v7>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$translator$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/experimental/otel/translator.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$otel$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/singletons/otel.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$async_caller$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/async_caller.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$messages$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/messages.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/env.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/_uuid.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$warn$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/warn.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/prompts.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/error.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompt_cache$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/prompt_cache/index.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/fs.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$fetch$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/singletons/fetch.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$profiles$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/profiles.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/fast-safe-stringify/index.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$serialize_worker$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/serialize_worker.js [app-route] (ecmascript)");
;
;
;
;
;
;
;
;
;
;
;
;
;
;
;
;
;
function assertPullPublicPromptAllowed(promptIdentifier, dangerouslyPullPublicPrompt) {
    const [owner] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseHubIdentifier"])(promptIdentifier);
    if (owner !== "-" && !dangerouslyPullPublicPrompt) {
        throw new Error("Pulling a public prompt by owner/name is disabled by default because prompts may contain untrusted serialized LangChain objects. If you trust this prompt, set `dangerouslyPullPublicPrompt: true` to acknowledge the risk.");
    }
}
/**
 * Catches timestamps without a timezone suffix.
 */ function _ensureUTCTimestamp(ts) {
    if (typeof ts === "string" && ts.length > 0 && !ts.includes("Z") && !ts.includes("+") && !ts.includes("-", 10)) {
        return ts + "Z";
    }
    return ts;
}
function _normalizeRunTimestamps(run) {
    return {
        ...run,
        start_time: _ensureUTCTimestamp(run.start_time),
        end_time: _ensureUTCTimestamp(run.end_time)
    };
}
function mergeRuntimeEnvIntoRun(run, cachedEnvVars, omitTracedRuntimeInfo) {
    if (omitTracedRuntimeInfo) {
        return run;
    }
    const runtimeEnv = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getRuntimeEnvironment"])();
    const envVars = cachedEnvVars ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvVarsMetadata"])();
    const extra = run.extra ?? {};
    const metadata = extra.metadata;
    run.extra = {
        ...extra,
        runtime: {
            ...runtimeEnv,
            ...extra?.runtime
        },
        metadata: {
            ...envVars,
            ...envVars.revision_id || "revision_id" in run && run.revision_id ? {
                revision_id: ("revision_id" in run ? run.revision_id : undefined) ?? envVars.revision_id
            } : {},
            ...metadata
        }
    };
    return run;
}
const getTracingSamplingRate = (configRate)=>{
    const samplingRateStr = configRate?.toString() ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("TRACING_SAMPLING_RATE");
    if (samplingRateStr === undefined) {
        return undefined;
    }
    const samplingRate = parseFloat(samplingRateStr);
    if (samplingRate < 0 || samplingRate > 1) {
        throw new Error(`LANGSMITH_TRACING_SAMPLING_RATE must be between 0 and 1 if set. Got: ${samplingRate}`);
    }
    return samplingRate;
};
// utility functions
const isLocalhost = (url)=>{
    const strippedUrl = url.replace("http://", "").replace("https://", "");
    const hostname = strippedUrl.split("/")[0].split(":")[0];
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
};
async function toArray(iterable) {
    const result = [];
    for await (const item of iterable){
        result.push(item);
    }
    return result;
}
function trimQuotes(str) {
    if (str === undefined) {
        return undefined;
    }
    return str.trim().replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");
}
const handle429 = async (response)=>{
    if (response?.status === 429) {
        const retryAfter = parseInt(response.headers.get("retry-after") ?? "10", 10) * 1000;
        if (retryAfter > 0) {
            await new Promise((resolve)=>setTimeout(resolve, retryAfter));
            // Return directly after calling this check
            return true;
        }
    }
    // Fall back to existing status checks
    return false;
};
function _formatFeedbackScore(score) {
    if (typeof score === "number") {
        // Truncate at 4 decimal places
        return Number(score.toFixed(4));
    }
    return score;
}
const DEFAULT_UNCOMPRESSED_BATCH_SIZE_LIMIT_BYTES = 24 * 1024 * 1024;
const DEFAULT_MAX_SIZE_BYTES = 1024 * 1024 * 1024; // 1GB
const SERVER_INFO_REQUEST_TIMEOUT_MS = 10000;
/** Maximum number of operations to batch in a single request. */ const DEFAULT_BATCH_SIZE_LIMIT = 100;
class AutoBatchQueue {
    constructor(maxSizeBytes){
        Object.defineProperty(this, "items", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: []
        });
        Object.defineProperty(this, "sizeBytes", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 0
        });
        Object.defineProperty(this, "maxSizeBytes", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        this.maxSizeBytes = maxSizeBytes ?? DEFAULT_MAX_SIZE_BYTES;
    }
    peek() {
        return this.items[0];
    }
    push(item) {
        let itemPromiseResolve;
        const itemPromise = new Promise((resolve)=>{
            // Setting itemPromiseResolve is synchronous with promise creation:
            // https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/Promise
            itemPromiseResolve = resolve;
        });
        // Use a cheap structural estimate for soft memory accounting (queue size
        // limit and downstream async caller memory tracking). The exact
        // serialization still happens later, off the hot path, when the batch is
        // assembled for sending.
        const size = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["estimateSerializedSize"])(item.item).size;
        // Check if adding this item would exceed the size limit
        // Allow the run if the queue is empty (to support large single traces)
        if (this.sizeBytes + size > this.maxSizeBytes && this.items.length > 0) {
            console.warn(`AutoBatchQueue size limit (${this.maxSizeBytes} bytes) exceeded. Dropping run with id: ${item.item.id}. ` + `Current queue size: ${this.sizeBytes} bytes, attempted addition: ${size} bytes.`);
            // Resolve immediately to avoid blocking caller
            itemPromiseResolve();
            return itemPromise;
        }
        this.items.push({
            action: item.action,
            payload: item.item,
            otelContext: item.otelContext,
            apiKey: item.apiKey,
            apiUrl: item.apiUrl,
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            itemPromiseResolve: itemPromiseResolve,
            itemPromise,
            size
        });
        this.sizeBytes += size;
        return itemPromise;
    }
    pop({ upToSizeBytes, upToSize }) {
        if (upToSizeBytes < 1) {
            throw new Error("Number of bytes to pop off may not be less than 1.");
        }
        const popped = [];
        let poppedSizeBytes = 0;
        // Pop items until we reach or exceed the size limit
        while(poppedSizeBytes + (this.peek()?.size ?? 0) < upToSizeBytes && this.items.length > 0 && popped.length < upToSize){
            const item = this.items.shift();
            if (item) {
                popped.push(item);
                poppedSizeBytes += item.size;
                this.sizeBytes -= item.size;
            }
        }
        // If there is an item on the queue we were unable to pop,
        // just return it as a single batch.
        if (popped.length === 0 && this.items.length > 0) {
            const item = this.items.shift();
            popped.push(item);
            poppedSizeBytes += item.size;
            this.sizeBytes -= item.size;
        }
        return [
            popped.map((it)=>({
                    action: it.action,
                    item: it.payload,
                    otelContext: it.otelContext,
                    apiKey: it.apiKey,
                    apiUrl: it.apiUrl,
                    size: it.size
                })),
            ()=>popped.forEach((it)=>it.itemPromiseResolve())
        ];
    }
}
class Client {
    get tracingMode() {
        return this._tracingMode;
    }
    get _fetch() {
        const fetchImplementation = this.fetchImplementation || (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$fetch$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["_getFetchImplementation"])(this.debug);
        return async (input, init)=>{
            let authHeader;
            const profileManagedAuthorization = this.getProfileManagedAuthorizationHeader(init);
            if (this.apiKey !== undefined) {
                authHeader = {
                    name: "x-api-key",
                    value: `${this.apiKey}`
                };
            } else if (!this.hasExplicitAuthHeader(init, profileManagedAuthorization)) {
                authHeader = await this.profileAuth?.getAuthHeader(fetchImplementation, init?.signal);
            }
            return fetchImplementation(input, this.applyCurrentAuthHeaders(init, authHeader, profileManagedAuthorization));
        };
    }
    getProfileManagedAuthorizationHeader(init) {
        if (!init?.headers || !this.profileAuth) {
            return undefined;
        }
        const authorization = new Headers(init.headers).get("Authorization");
        if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$profiles$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["hasValue"])(authorization)) {
            return undefined;
        }
        return this.profileAuth.isProfileAuthorizationHeader(authorization ?? "") ? authorization ?? undefined : undefined;
    }
    isProfileManagedAuthorizationHeader(value, profileManagedAuthorization) {
        return value === profileManagedAuthorization || this.profileAuth?.isProfileAuthorizationHeader(value) === true;
    }
    hasExplicitAuthHeader(init, profileManagedAuthorization) {
        if (!init?.headers) {
            return false;
        }
        const headers = new Headers(init.headers);
        if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$profiles$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["hasValue"])(headers.get("x-api-key"))) {
            return true;
        }
        const authorization = headers.get("Authorization");
        if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$profiles$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["hasValue"])(authorization)) {
            return false;
        }
        return !this.isProfileManagedAuthorizationHeader(authorization ?? "", profileManagedAuthorization);
    }
    applyCurrentAuthHeaders(init, authHeader, profileManagedAuthorization) {
        if (!authHeader) {
            return init;
        }
        const applyAuth = (headers)=>{
            if (this.apiKey !== undefined && authHeader.name === "x-api-key") {
                headers.delete("Authorization");
                if (!headers.has("x-api-key")) {
                    headers.set("x-api-key", authHeader.value);
                }
                return headers;
            }
            if (authHeader.name === "Authorization") {
                if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$profiles$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["hasValue"])(headers.get("x-api-key"))) {
                    return headers;
                }
                const authorization = headers.get("Authorization");
                if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$profiles$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["hasValue"])(authorization) && !this.isProfileManagedAuthorizationHeader(authorization ?? "", profileManagedAuthorization)) {
                    return headers;
                }
                headers.set("Authorization", authHeader.value);
                return headers;
            }
            const authorization = headers.get("Authorization");
            if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$profiles$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["hasValue"])(authorization) && !this.isProfileManagedAuthorizationHeader(authorization ?? "", profileManagedAuthorization)) {
                return headers;
            }
            if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$profiles$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["hasValue"])(authorization)) {
                headers.delete("Authorization");
            }
            if (!headers.has("x-api-key")) {
                headers.set("x-api-key", authHeader.value);
            }
            return headers;
        };
        if (!init) {
            return {
                headers: {
                    [authHeader.name]: authHeader.value
                }
            };
        }
        if (init.headers instanceof Headers) {
            return {
                ...init,
                headers: applyAuth(new Headers(init.headers))
            };
        }
        if (Array.isArray(init.headers)) {
            return {
                ...init,
                headers: applyAuth(new Headers(init.headers))
            };
        }
        const headers = {
            ...init.headers ?? {}
        };
        const getHeaderKey = (name)=>Object.keys(headers).find((key)=>key.toLowerCase() === name);
        const getHeader = (name)=>{
            const key = getHeaderKey(name);
            return key ? headers[key] : undefined;
        };
        const hasApiKey = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$profiles$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["hasValue"])(getHeader("x-api-key"));
        const authorization = getHeader("authorization");
        const hasExplicitAuthorization = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$profiles$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["hasValue"])(authorization) && !this.isProfileManagedAuthorizationHeader(authorization ?? "", profileManagedAuthorization);
        if (this.apiKey !== undefined && authHeader.name === "x-api-key") {
            const authorizationKey = getHeaderKey("authorization");
            if (authorizationKey) {
                delete headers[authorizationKey];
            }
            if (!hasApiKey) {
                headers["x-api-key"] = authHeader.value;
            }
            return {
                ...init,
                headers
            };
        }
        if (authHeader.name === "Authorization") {
            if (!hasApiKey && !hasExplicitAuthorization) {
                const authorizationKey = getHeaderKey("authorization");
                if (authorizationKey && authorizationKey !== "Authorization") {
                    delete headers[authorizationKey];
                }
                headers.Authorization = authHeader.value;
            }
            return {
                ...init,
                headers
            };
        }
        if (!hasExplicitAuthorization) {
            const authorizationKey = getHeaderKey("authorization");
            if (authorizationKey) {
                delete headers[authorizationKey];
            }
            if (!hasApiKey) {
                headers["x-api-key"] = authHeader.value;
            }
        }
        return {
            ...init,
            headers
        };
    }
    /**
     * Serialize a payload for tracing, optionally offloading the work to a
     * Node worker thread when the runtime supports worker_threads.
     *
     * Falls back to synchronous serialization when:
     *  - manualFlushMode is enabled (serverless: worker boot cost > benefit)
     *  - worker_threads is unavailable (non-Node runtimes)
     *  - the payload contains values that can't be structured-cloned across
     *    threads (functions, non-cloneable class instances, streams, etc.)
     *  - the worker throws for any other reason
     *
     * In all fallback cases the returned bytes are identical to the sync path.
     */ _trackDrain(promise) {
        this._pendingDrains.add(promise);
        promise.finally(()=>{
            this._pendingDrains.delete(promise);
        });
    }
    async _serializeBody(payload, errorContext) {
        if (this.manualFlushMode) {
            return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["serialize"])(payload, errorContext);
        }
        // Shape-aware gate: worker offload pays for itself only when the
        // payload is dominated by one or more large strings (V8 can refcount
        // those across isolates instead of copying). For structure-heavy
        // payloads -- many keys, deep nesting, lots of small strings -- the
        // structuredClone walk plus thread-hop cost exceeds the JSON.stringify
        // cost we would pay inline, so we fall through to sync serialize.
        if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$serialize_worker$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["hasLargeString"])(payload)) {
            return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["serialize"])(payload, errorContext);
        }
        if (this._serializeWorker === undefined) {
            this._serializeWorker = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$serialize_worker$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getSharedSerializeWorker"])();
        }
        if (this._serializeWorker === null) {
            return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["serialize"])(payload, errorContext);
        }
        try {
            const bytes = await this._serializeWorker.serialize(payload);
            if (bytes === null) {
                // Worker subsystem unavailable; cache the null to skip re-entry.
                this._serializeWorker = null;
                return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["serialize"])(payload, errorContext);
            }
            return bytes;
        } catch  {
            // DataCloneError, worker crash, etc. Fall back silently.
            return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["serialize"])(payload, errorContext);
        }
    }
    constructor(config = {}){
        Object.defineProperty(this, "apiKey", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "apiUrl", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "webUrl", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "workspaceId", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "caller", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "batchIngestCaller", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "timeout_ms", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "_tenantId", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: null
        });
        Object.defineProperty(this, "hideInputs", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "hideOutputs", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "hideMetadata", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "omitTracedRuntimeInfo", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "tracingSampleRate", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "filteredPostUuids", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: new Set()
        });
        Object.defineProperty(this, "autoBatchTracing", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: true
        });
        Object.defineProperty(this, "autoBatchQueue", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "autoBatchTimeout", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "autoBatchAggregationDelayMs", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 250
        });
        Object.defineProperty(this, "batchSizeBytesLimit", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "batchSizeLimit", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "fetchOptions", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "settings", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "blockOnRootRunFinalization", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getEnvironmentVariable"])("LANGSMITH_TRACING_BACKGROUND") === "false"
        });
        Object.defineProperty(this, "traceBatchConcurrency", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 5
        });
        Object.defineProperty(this, "_serverInfo", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Object.defineProperty(this, "_getServerInfoPromise", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "manualFlushMode", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: false
        });
        Object.defineProperty(this, "_serializeWorker", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        /**
         * Tracks in-flight drainAutoBatchQueue promises so awaitPendingTraceBatches
         * can wait on them even if the flush involves async work (worker-thread
         * serialize) that hasn't yet registered with batchIngestCaller.queue.
         */ Object.defineProperty(this, "_pendingDrains", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: new Set()
        });
        Object.defineProperty(this, "langSmithToOTELTranslator", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "_tracingMode", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: "langsmith"
        });
        Object.defineProperty(this, "fetchImplementation", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "cachedLSEnvVarsForMetadata", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "_promptCache", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "profileAuth", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "multipartStreamingDisabled", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("DISABLE_MULTIPART_STREAMING") === "true"
        });
        Object.defineProperty(this, "_multipartDisabled", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: false
        });
        Object.defineProperty(this, "_runCompressionDisabled", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("DISABLE_RUN_COMPRESSION") === "true"
        });
        Object.defineProperty(this, "failedTracesDir", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "failedTracesMaxBytes", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: 100 * 1024 * 1024
        });
        Object.defineProperty(this, "_customHeaders", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: {}
        });
        Object.defineProperty(this, "debug", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getEnvironmentVariable"])("LANGSMITH_DEBUG") === "true"
        });
        const defaultConfig = Client.getDefaultClientConfig();
        this.tracingSampleRate = getTracingSamplingRate(config.tracingSamplingRate);
        this.apiUrl = trimQuotes(config.apiUrl ?? defaultConfig.apiUrl) ?? "";
        if (this.apiUrl.endsWith("/")) {
            this.apiUrl = this.apiUrl.slice(0, -1);
        }
        const configuredApiKey = trimQuotes(config.apiKey ?? defaultConfig.apiKey);
        this.apiKey = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$profiles$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["hasValue"])(configuredApiKey) ? configuredApiKey : undefined;
        this.profileAuth = this.apiKey !== undefined ? undefined : defaultConfig.profileAuth;
        this.webUrl = trimQuotes(config.webUrl ?? defaultConfig.webUrl);
        if (this.webUrl?.endsWith("/")) {
            this.webUrl = this.webUrl.slice(0, -1);
        }
        this.workspaceId = trimQuotes(config.workspaceId ?? defaultConfig.workspaceId);
        this.timeout_ms = config.timeout_ms ?? 90_000;
        this.caller = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$async_caller$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["AsyncCaller"]({
            ...config.callerOptions ?? {},
            maxRetries: 4,
            debug: config.debug ?? this.debug
        });
        this.traceBatchConcurrency = config.traceBatchConcurrency ?? this.traceBatchConcurrency;
        if (this.traceBatchConcurrency < 1) {
            throw new Error("Trace batch concurrency must be positive.");
        }
        this.debug = config.debug ?? this.debug;
        this.fetchImplementation = config.fetchImplementation;
        // Failed trace dump configuration
        this.failedTracesDir = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("FAILED_TRACES_DIR") || undefined;
        const failedTracesMb = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("FAILED_TRACES_MAX_MB");
        if (failedTracesMb) {
            const n = parseInt(failedTracesMb, 10);
            if (Number.isFinite(n) && n > 0) {
                this.failedTracesMaxBytes = n * 1024 * 1024;
            }
        }
        // Use maxIngestMemoryBytes for both queues
        const maxMemory = config.maxIngestMemoryBytes ?? DEFAULT_MAX_SIZE_BYTES;
        this.batchIngestCaller = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$async_caller$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["AsyncCaller"]({
            maxRetries: 4,
            maxConcurrency: this.traceBatchConcurrency,
            maxQueueSizeBytes: maxMemory,
            ...config.callerOptions ?? {},
            onFailedResponseHook: handle429,
            debug: config.debug ?? this.debug
        });
        this.hideInputs = config.hideInputs ?? config.anonymizer ?? defaultConfig.hideInputs;
        this.hideOutputs = config.hideOutputs ?? config.anonymizer ?? defaultConfig.hideOutputs;
        this.hideMetadata = config.hideMetadata ?? defaultConfig.hideMetadata;
        this.omitTracedRuntimeInfo = config.omitTracedRuntimeInfo ?? false;
        this.autoBatchTracing = config.autoBatchTracing ?? this.autoBatchTracing;
        this.autoBatchQueue = new AutoBatchQueue(maxMemory);
        this.blockOnRootRunFinalization = config.blockOnRootRunFinalization ?? this.blockOnRootRunFinalization;
        this.batchSizeBytesLimit = config.batchSizeBytesLimit;
        this.batchSizeLimit = config.batchSizeLimit;
        this.fetchOptions = config.fetchOptions || {};
        this.manualFlushMode = config.manualFlushMode ?? this.manualFlushMode;
        this._tracingMode = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["resolveTracingMode"])(config.tracingMode);
        if (this._tracingMode === "otel") {
            this.langSmithToOTELTranslator = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$experimental$2f$otel$2f$translator$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["LangSmithToOTELTranslator"]();
        }
        // Cache metadata env vars once during construction to avoid repeatedly scanning process.env
        this.cachedLSEnvVarsForMetadata = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvVarsMetadata"])();
        // Initialize prompt cache
        // Handle backwards compatibility for deprecated `cache` parameter
        if (config.cache !== undefined && config.disablePromptCache) {
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$warn$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["warnOnce"])("Both 'cache' and 'disablePromptCache' were provided. " + "The 'cache' parameter is deprecated and will be removed in a future version. " + "Using 'cache' parameter value.");
        }
        if (config.cache !== undefined) {
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$warn$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["warnOnce"])("The 'cache' parameter is deprecated and will be removed in a future version. " + "Use 'configureGlobalPromptCache()' to configure the global cache, or " + "'disablePromptCache: true' to disable caching for this client.");
            // Handle old cache parameter
            if (config.cache === false) {
                this._promptCache = undefined;
            } else if (config.cache === true) {
                this._promptCache = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompt_cache$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["promptCacheSingleton"];
            } else {
                // Custom PromptCache instance provided
                this._promptCache = config.cache;
            }
        } else if (!config.disablePromptCache) {
            // Use the global singleton instance
            this._promptCache = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompt_cache$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["promptCacheSingleton"];
        }
        // Initialize custom headers
        this._customHeaders = config.headers ?? {};
    }
    static getDefaultClientConfig() {
        const profileConfig = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$profiles$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["loadProfileClientConfig"])();
        const envApiKey = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("API_KEY");
        const envApiUrl = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("ENDPOINT");
        const envWorkspaceId = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("WORKSPACE_ID");
        const envAuthSet = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$profiles$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["hasValue"])(envApiKey);
        const apiUrl = envApiUrl ?? profileConfig.apiUrl ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$profiles$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["DEFAULT_API_URL"];
        const workspaceId = envWorkspaceId ?? profileConfig.workspaceId;
        const hideInputs = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("HIDE_INPUTS") === "true";
        const hideOutputs = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("HIDE_OUTPUTS") === "true";
        const hideMetadata = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("HIDE_METADATA") === "true";
        return {
            apiUrl: apiUrl,
            apiKey: envApiKey,
            webUrl: undefined,
            hideInputs: hideInputs,
            hideOutputs: hideOutputs,
            hideMetadata: hideMetadata,
            workspaceId: workspaceId,
            oauthAccessToken: !envAuthSet ? profileConfig.oauthAccessToken : undefined,
            oauthRefreshToken: !envAuthSet ? profileConfig.oauthRefreshToken : undefined,
            profileAuth: !envAuthSet ? profileConfig.profileAuth : undefined
        };
    }
    getHostUrl() {
        if (this.webUrl) {
            return this.webUrl;
        } else if (isLocalhost(this.apiUrl)) {
            this.webUrl = "http://localhost:3000";
            return this.webUrl;
        } else if (this.apiUrl.endsWith("/api/v1")) {
            this.webUrl = this.apiUrl.replace("/api/v1", "");
            return this.webUrl;
        } else if (this.apiUrl.includes("/api") && !this.apiUrl.split(".", 1)[0].endsWith("api")) {
            this.webUrl = this.apiUrl.replace("/api", "");
            return this.webUrl;
        } else if (this.apiUrl.split(".", 1)[0].includes("dev")) {
            this.webUrl = "https://dev.smith.langchain.com";
            return this.webUrl;
        } else if (this.apiUrl.split(".", 1)[0].includes("eu")) {
            this.webUrl = "https://eu.smith.langchain.com";
            return this.webUrl;
        } else if (this.apiUrl.split(".", 1)[0].includes("aws")) {
            this.webUrl = "https://aws.smith.langchain.com";
            return this.webUrl;
        } else if (this.apiUrl.split(".", 1)[0].includes("apac")) {
            this.webUrl = "https://apac.smith.langchain.com";
            return this.webUrl;
        } else if (this.apiUrl.split(".", 1)[0].includes("beta")) {
            this.webUrl = "https://beta.smith.langchain.com";
            return this.webUrl;
        } else {
            this.webUrl = "https://smith.langchain.com";
            return this.webUrl;
        }
    }
    get _mergedHeaders() {
        // Start with custom headers so they don't override required headers
        const headers = {
            "User-Agent": `langsmith-js/${__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["__version__"]}`,
            ...this._customHeaders
        };
        // Required headers that should not be overridden
        if (this.apiKey !== undefined) {
            headers["x-api-key"] = `${this.apiKey}`;
        } else {
            const profileAuthHeader = this.profileAuth?.currentAuthHeader();
            if (profileAuthHeader) {
                headers[profileAuthHeader.name] = profileAuthHeader.value;
            }
        }
        if (this.workspaceId) {
            headers["x-tenant-id"] = this.workspaceId;
        }
        return headers;
    }
    /**
     * Get or set custom headers for the client.
     * Custom headers are merged with default headers (User-Agent, x-api-key, x-tenant-id).
     * Custom headers will not override the default required headers.
     */ get headers() {
        return this._customHeaders;
    }
    set headers(value) {
        this._customHeaders = value ?? {};
    }
    _getPlatformEndpointPath(path) {
        // Check if apiUrl already ends with /v1 or /v1/ to avoid double /v1/v1/ paths
        const needsV1Prefix = this.apiUrl.slice(-3) !== "/v1" && this.apiUrl.slice(-4) !== "/v1/";
        return needsV1Prefix ? `/v1/platform/${path}` : `/platform/${path}`;
    }
    async processInputs(inputs) {
        if (this.hideInputs === false) {
            return inputs;
        }
        if (this.hideInputs === true) {
            return {};
        }
        if (typeof this.hideInputs === "function") {
            return this.hideInputs(inputs);
        }
        return inputs;
    }
    async processOutputs(outputs) {
        if (this.hideOutputs === false) {
            return outputs;
        }
        if (this.hideOutputs === true) {
            return {};
        }
        if (typeof this.hideOutputs === "function") {
            return this.hideOutputs(outputs);
        }
        return outputs;
    }
    async processMetadata(metadata) {
        if (this.hideMetadata === false) {
            return metadata;
        }
        if (this.hideMetadata === true) {
            return {};
        }
        if (typeof this.hideMetadata === "function") {
            return this.hideMetadata(metadata);
        }
        return metadata;
    }
    /**
     * Filter content from new_token events to prevent streaming LLM output
     * from being uploaded via events.
     */ _filterNewTokenEvents(events) {
        if (!events || events.length === 0) {
            return events;
        }
        return events.map((event)=>{
            if (event.name === "new_token") {
                // Remove the kwargs containing the token data
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                const { kwargs: _, ...rest } = event;
                return rest;
            }
            return event;
        });
    }
    async prepareRunCreateOrUpdateInputs(run) {
        const runParams = {
            ...run
        };
        if (runParams.inputs !== undefined) {
            runParams.inputs = await this.processInputs(runParams.inputs);
        }
        if (runParams.outputs !== undefined) {
            runParams.outputs = await this.processOutputs(runParams.outputs);
        }
        if (runParams.extra != null && "metadata" in runParams.extra) {
            runParams.extra = {
                ...runParams.extra,
                metadata: await this.processMetadata(runParams.extra.metadata)
            };
        }
        if (runParams.events !== undefined) {
            runParams.events = this._filterNewTokenEvents(runParams.events);
        }
        return runParams;
    }
    async _getResponse(path, queryParams) {
        const paramsString = queryParams?.toString() ?? "";
        const url = `${this.apiUrl}${path}?${paramsString}`;
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(url, {
                method: "GET",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, `fetch ${path}`);
            return res;
        });
        return response;
    }
    async _get(path, queryParams) {
        const response = await this._getResponse(path, queryParams);
        return response.json();
    }
    async *_getPaginated(path, queryParams = new URLSearchParams(), transform) {
        let offset = Number(queryParams.get("offset")) || 0;
        const limit = Number(queryParams.get("limit")) || 100;
        while(true){
            queryParams.set("offset", String(offset));
            queryParams.set("limit", String(limit));
            const url = `${this.apiUrl}${path}?${queryParams}`;
            const response = await this.caller.call(async ()=>{
                const res = await this._fetch(url, {
                    method: "GET",
                    headers: this._mergedHeaders,
                    signal: AbortSignal.timeout(this.timeout_ms),
                    ...this.fetchOptions
                });
                await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, `fetch ${path}`);
                return res;
            });
            const items = transform ? transform(await response.json()) : await response.json();
            if (items.length === 0) {
                break;
            }
            yield items;
            if (items.length < limit) {
                break;
            }
            offset += items.length;
        }
    }
    async *_getCursorPaginatedList(path, body = null, requestMethod = "POST", dataKey = "runs") {
        const bodyParams = body ? {
            ...body
        } : {};
        while(true){
            const body = JSON.stringify(bodyParams);
            const response = await this.caller.call(async ()=>{
                const res = await this._fetch(`${this.apiUrl}${path}`, {
                    method: requestMethod,
                    headers: {
                        ...this._mergedHeaders,
                        "Content-Type": "application/json"
                    },
                    signal: AbortSignal.timeout(this.timeout_ms),
                    ...this.fetchOptions,
                    body
                });
                await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, `fetch ${path}`);
                return res;
            });
            const responseBody = await response.json();
            if (!responseBody) {
                break;
            }
            if (!responseBody[dataKey]) {
                break;
            }
            yield responseBody[dataKey];
            const cursors = responseBody.cursors;
            if (!cursors) {
                break;
            }
            if (!cursors.next) {
                break;
            }
            bodyParams.cursor = cursors.next;
        }
    }
    // Allows mocking for tests
    _shouldSample() {
        if (this.tracingSampleRate === undefined) {
            return true;
        }
        return Math.random() < this.tracingSampleRate;
    }
    _filterForSampling(runs, patch = false) {
        if (this.tracingSampleRate === undefined) {
            return runs;
        }
        if (patch) {
            const sampled = [];
            for (const run of runs){
                if (!this.filteredPostUuids.has(run.trace_id)) {
                    sampled.push(run);
                } else if (run.id === run.trace_id) {
                    this.filteredPostUuids.delete(run.trace_id);
                }
            }
            return sampled;
        } else {
            // For new runs, sample at trace level to maintain consistency
            const sampled = [];
            for (const run of runs){
                const traceId = run.trace_id ?? run.id;
                // If we've already made a decision about this trace, follow it
                if (this.filteredPostUuids.has(traceId)) {
                    continue;
                }
                // For new traces, apply sampling
                if (run.id === traceId) {
                    if (this._shouldSample()) {
                        sampled.push(run);
                    } else {
                        this.filteredPostUuids.add(traceId);
                    }
                } else {
                    // Child runs follow their trace's sampling decision
                    sampled.push(run);
                }
            }
            return sampled;
        }
    }
    async _getBatchSizeLimitBytes() {
        const serverInfo = await this._ensureServerInfo();
        return this.batchSizeBytesLimit ?? serverInfo?.batch_ingest_config?.size_limit_bytes ?? DEFAULT_UNCOMPRESSED_BATCH_SIZE_LIMIT_BYTES;
    }
    /**
     * Get the maximum number of operations to batch in a single request.
     */ async _getBatchSizeLimit() {
        const serverInfo = await this._ensureServerInfo();
        return this.batchSizeLimit ?? serverInfo?.batch_ingest_config?.size_limit ?? DEFAULT_BATCH_SIZE_LIMIT;
    }
    async _getDatasetExamplesMultiPartSupport() {
        const serverInfo = await this._ensureServerInfo();
        return serverInfo.instance_flags?.dataset_examples_multipart_enabled ?? false;
    }
    drainAutoBatchQueue({ batchSizeLimitBytes, batchSizeLimit }) {
        const promises = [];
        while(this.autoBatchQueue.items.length > 0){
            const [batch, done] = this.autoBatchQueue.pop({
                upToSizeBytes: batchSizeLimitBytes,
                upToSize: batchSizeLimit
            });
            if (!batch.length) {
                done();
                break;
            }
            const batchesByDestination = batch.reduce((acc, item)=>{
                const apiUrl = item.apiUrl ?? this.apiUrl;
                const apiKey = item.apiKey ?? this.apiKey;
                const isDefault = item.apiKey === this.apiKey && item.apiUrl === this.apiUrl;
                const batchKey = isDefault ? "default" : `${apiUrl}|${apiKey}`;
                if (!acc[batchKey]) {
                    acc[batchKey] = [];
                }
                acc[batchKey].push(item);
                return acc;
            }, {});
            const batchPromises = [];
            for (const [batchKey, batch] of Object.entries(batchesByDestination)){
                const batchPromise = this._processBatch(batch, {
                    apiUrl: batchKey === "default" ? undefined : batchKey.split("|")[0],
                    apiKey: batchKey === "default" ? undefined : batchKey.split("|")[1]
                });
                batchPromises.push(batchPromise);
            }
            // Wait for all batches to complete, then call the overall done callback
            const allBatchesPromise = Promise.all(batchPromises).finally(done);
            promises.push(allBatchesPromise);
        }
        return Promise.all(promises);
    }
    /**
     * Persist a failed trace payload to a local fallback directory.
     *
     * Saves a self-contained JSON file containing the endpoint path, the HTTP
     * headers required for replay, and the base64-encoded request body.
     * Can be replayed later with a simple POST:
     *
     *   POST /<endpoint>
     *   Content-Type: <value from saved headers>
     *   [Content-Encoding: <value from saved headers>]
     *   <decoded body>
     */ static async _writeTraceToFallbackDir(directory, body, replayHeaders, endpoint, maxBytes) {
        try {
            const bodyBuffer = typeof body === "string" ? Buffer.from(body, "utf8") : Buffer.from(body);
            const envelope = JSON.stringify({
                version: 1,
                endpoint,
                headers: replayHeaders,
                body_base64: bodyBuffer.toString("base64")
            });
            const filename = `trace_${Date.now()}_${__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v4$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__default__as__v4$3e$__["v4"]().slice(0, 8)}.json`;
            const filepath = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["path"].join(directory, filename);
            if (!Client._fallbackDirsCreated.has(directory)) {
                await __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["mkdir"](directory);
                Client._fallbackDirsCreated.add(directory);
            }
            // Check budget before writing — drop new traces if over limit.
            if (maxBytes !== undefined && maxBytes > 0) {
                try {
                    const entries = await __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["readdir"](directory);
                    const traceFiles = entries.filter((f)=>f.startsWith("trace_") && f.endsWith(".json"));
                    let total = 0;
                    for (const name of traceFiles){
                        const { size } = await __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["stat"](__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["path"].join(directory, name));
                        total += size;
                    }
                    if (total >= maxBytes) {
                        console.warn(`Could not write trace to fallback dir ${directory} as it's ` + `already over size limit (${total} bytes >= ${maxBytes} bytes). ` + `Increase LANGSMITH_FAILED_TRACES_MAX_MB if possible.`);
                        return;
                    }
                } catch  {
                // budget check errors must never prevent writing
                }
            }
            await __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fs$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["writeFileAtomic"](filepath, envelope);
            console.warn(`LangSmith trace upload failed; data saved to ${filepath} for later replay.`);
        } catch (writeErr) {
            console.error(`LangSmith tracing error: could not write trace to fallback dir ${directory}:`, writeErr);
        }
    }
    async _processBatch(batch, options) {
        if (!batch.length) {
            return;
        }
        // Calculate total batch size for queue tracking
        const batchSizeBytes = batch.reduce((sum, item)=>sum + (item.size ?? 0), 0);
        try {
            if (this.langSmithToOTELTranslator !== undefined) {
                this._sendBatchToOTELTranslator(batch);
            } else {
                const ingestParams = {
                    runCreates: batch.filter((item)=>item.action === "create").map((item)=>item.item),
                    runUpdates: batch.filter((item)=>item.action === "update").map((item)=>item.item)
                };
                const serverInfo = await this._ensureServerInfo();
                const useMultipart = !this._multipartDisabled && (serverInfo?.batch_ingest_config?.use_multipart_endpoint ?? true);
                if (useMultipart) {
                    const useGzip = !this._runCompressionDisabled && serverInfo?.instance_flags?.gzip_body_enabled;
                    try {
                        await this.multipartIngestRuns(ingestParams, {
                            ...options,
                            useGzip,
                            sizeBytes: batchSizeBytes
                        });
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    } catch (e) {
                        if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["isLangSmithNotFoundError"])(e)) {
                            // Fallback to batch ingest if multipart endpoint returns 404
                            // Disable multipart for future requests
                            this._multipartDisabled = true;
                            await this.batchIngestRuns(ingestParams, {
                                ...options,
                                sizeBytes: batchSizeBytes
                            });
                        } else {
                            throw e;
                        }
                    }
                } else {
                    await this.batchIngestRuns(ingestParams, {
                        ...options,
                        sizeBytes: batchSizeBytes
                    });
                }
            }
        } catch (e) {
            console.error("Error exporting batch:", e);
        }
    }
    _sendBatchToOTELTranslator(batch) {
        if (this.langSmithToOTELTranslator !== undefined) {
            const otelContextMap = new Map();
            const operations = [];
            for (const item of batch){
                if (item.item.id && item.otelContext) {
                    otelContextMap.set(item.item.id, item.otelContext);
                    if (item.action === "create") {
                        operations.push({
                            operation: "post",
                            id: item.item.id,
                            trace_id: item.item.trace_id ?? item.item.id,
                            run: item.item
                        });
                    } else {
                        operations.push({
                            operation: "patch",
                            id: item.item.id,
                            trace_id: item.item.trace_id ?? item.item.id,
                            run: item.item
                        });
                    }
                }
            }
            this.langSmithToOTELTranslator.exportBatch(operations, otelContextMap);
        }
    }
    async processRunOperation(item) {
        clearTimeout(this.autoBatchTimeout);
        this.autoBatchTimeout = undefined;
        item.item = mergeRuntimeEnvIntoRun(item.item, this.cachedLSEnvVarsForMetadata, this.omitTracedRuntimeInfo);
        const itemPromise = this.autoBatchQueue.push(item);
        if (this.manualFlushMode) {
            // Rely on manual flushing in serverless environments
            return itemPromise;
        }
        const sizeLimitBytes = await this._getBatchSizeLimitBytes();
        const sizeLimit = await this._getBatchSizeLimit();
        if (this.autoBatchQueue.sizeBytes > sizeLimitBytes || this.autoBatchQueue.items.length > sizeLimit) {
            this._trackDrain(this.drainAutoBatchQueue({
                batchSizeLimitBytes: sizeLimitBytes,
                batchSizeLimit: sizeLimit
            }));
        }
        if (this.autoBatchQueue.items.length > 0) {
            this.autoBatchTimeout = setTimeout(()=>{
                this.autoBatchTimeout = undefined;
                this._trackDrain(this.drainAutoBatchQueue({
                    batchSizeLimitBytes: sizeLimitBytes,
                    batchSizeLimit: sizeLimit
                }));
            }, this.autoBatchAggregationDelayMs);
        }
        return itemPromise;
    }
    async _getServerInfo() {
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/info`, {
                method: "GET",
                headers: {
                    ...this._mergedHeaders,
                    Accept: "application/json"
                },
                signal: AbortSignal.timeout(SERVER_INFO_REQUEST_TIMEOUT_MS),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "get server info");
            return res;
        });
        const json = await response.json();
        if (this.debug) {
            console.log("\n=== LangSmith Server Configuration ===\n" + JSON.stringify(json, null, 2) + "\n");
        }
        return json;
    }
    async _ensureServerInfo() {
        if (this._getServerInfoPromise === undefined) {
            this._getServerInfoPromise = (async ()=>{
                if (this._serverInfo === undefined) {
                    try {
                        this._serverInfo = await this._getServerInfo();
                    } catch (e) {
                        console.warn(`[LANGSMITH]: Failed to fetch info on supported operations. Falling back to batch operations and default limits. Info: ${e.status ?? "Unspecified status code"} ${e.message}`);
                    }
                }
                return this._serverInfo ?? {};
            })();
        }
        return this._getServerInfoPromise.then((serverInfo)=>{
            if (this._serverInfo === undefined) {
                this._getServerInfoPromise = undefined;
            }
            return serverInfo;
        });
    }
    async _getSettings() {
        if (!this.settings) {
            this.settings = this._get("/settings");
        }
        return await this.settings;
    }
    /**
     * Flushes current queued traces.
     */ async flush() {
        const sizeLimitBytes = await this._getBatchSizeLimitBytes();
        const sizeLimit = await this._getBatchSizeLimit();
        await this.drainAutoBatchQueue({
            batchSizeLimitBytes: sizeLimitBytes,
            batchSizeLimit: sizeLimit
        });
    }
    _cloneCurrentOTELContext() {
        const otel_trace = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$otel$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getOTELTrace"])();
        const otel_context = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$otel$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getOTELContext"])();
        if (this.langSmithToOTELTranslator !== undefined) {
            const currentSpan = otel_trace.getActiveSpan();
            if (currentSpan) {
                return otel_trace.setSpan(otel_context.active(), currentSpan);
            }
        }
        return undefined;
    }
    async createRun(run, options) {
        if (!this._filterForSampling([
            run
        ]).length) {
            return;
        }
        const headers = {
            ...this._mergedHeaders,
            "Content-Type": "application/json"
        };
        const session_name = run.project_name;
        delete run.project_name;
        const runCreate = await this.prepareRunCreateOrUpdateInputs({
            session_name,
            ...run,
            start_time: run.start_time ?? Date.now()
        });
        if (this.autoBatchTracing && runCreate.trace_id !== undefined && runCreate.dotted_order !== undefined) {
            const otelContext = this._cloneCurrentOTELContext();
            void this.processRunOperation({
                action: "create",
                item: runCreate,
                otelContext,
                apiKey: options?.apiKey,
                apiUrl: options?.apiUrl
            }).catch(console.error);
            return;
        }
        const mergedRunCreateParam = mergeRuntimeEnvIntoRun(runCreate, this.cachedLSEnvVarsForMetadata, this.omitTracedRuntimeInfo);
        if (options?.apiKey !== undefined) {
            headers["x-api-key"] = options.apiKey;
        }
        if (options?.workspaceId !== undefined) {
            headers["x-tenant-id"] = options.workspaceId;
        }
        const body = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["serialize"])(mergedRunCreateParam, `Creating run with id: ${mergedRunCreateParam.id}`);
        await this.caller.call(async ()=>{
            const res = await this._fetch(`${options?.apiUrl ?? this.apiUrl}/runs`, {
                method: "POST",
                headers,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "create run", true);
            return res;
        });
    }
    /**
     * Batch ingest/upsert multiple runs in the Langsmith system.
     * @param runs
     */ async batchIngestRuns({ runCreates, runUpdates }, options) {
        if (runCreates === undefined && runUpdates === undefined) {
            return;
        }
        let preparedCreateParams = await Promise.all(runCreates?.map((create)=>this.prepareRunCreateOrUpdateInputs(create)) ?? []);
        let preparedUpdateParams = await Promise.all(runUpdates?.map((update)=>this.prepareRunCreateOrUpdateInputs(update)) ?? []);
        if (preparedCreateParams.length > 0 && preparedUpdateParams.length > 0) {
            const createById = preparedCreateParams.reduce((params, run)=>{
                if (!run.id) {
                    return params;
                }
                params[run.id] = run;
                return params;
            }, {});
            const standaloneUpdates = [];
            for (const updateParam of preparedUpdateParams){
                if (updateParam.id !== undefined && createById[updateParam.id]) {
                    createById[updateParam.id] = {
                        ...createById[updateParam.id],
                        ...updateParam
                    };
                } else {
                    standaloneUpdates.push(updateParam);
                }
            }
            preparedCreateParams = Object.values(createById);
            preparedUpdateParams = standaloneUpdates;
        }
        const rawBatch = {
            post: preparedCreateParams,
            patch: preparedUpdateParams
        };
        if (!rawBatch.post.length && !rawBatch.patch.length) {
            return;
        }
        const batchChunks = {
            post: [],
            patch: []
        };
        for (const k of [
            "post",
            "patch"
        ]){
            const key = k;
            const batchItems = rawBatch[key].reverse();
            let batchItem = batchItems.pop();
            while(batchItem !== undefined){
                // Type is wrong but this is a deprecated code path anyway
                batchChunks[key].push(batchItem);
                batchItem = batchItems.pop();
            }
        }
        if (batchChunks.post.length > 0 || batchChunks.patch.length > 0) {
            const runIds = batchChunks.post.map((item)=>item.id).concat(batchChunks.patch.map((item)=>item.id)).join(",");
            await this._postBatchIngestRuns(await this._serializeBody(batchChunks, `Ingesting runs with ids: ${runIds}`), options);
        }
    }
    async _postBatchIngestRuns(body, options) {
        const headers = {
            ...this._mergedHeaders,
            "Content-Type": "application/json",
            Accept: "application/json"
        };
        if (options?.apiKey !== undefined) {
            headers["x-api-key"] = options.apiKey;
        }
        await this.batchIngestCaller.callWithOptions({
            sizeBytes: options?.sizeBytes
        }, async ()=>{
            const res = await this._fetch(`${options?.apiUrl ?? this.apiUrl}/runs/batch`, {
                method: "POST",
                headers,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "batch create run", true);
            return res;
        });
    }
    /**
     * Batch ingest/upsert multiple runs in the Langsmith system.
     * @param runs
     */ async multipartIngestRuns({ runCreates, runUpdates }, options) {
        if (runCreates === undefined && runUpdates === undefined) {
            return;
        }
        // transform and convert to dicts
        const allAttachments = {};
        let preparedCreateParams = [];
        for (const create of runCreates ?? []){
            const preparedCreate = await this.prepareRunCreateOrUpdateInputs(create);
            if (preparedCreate.id !== undefined && preparedCreate.attachments !== undefined) {
                allAttachments[preparedCreate.id] = preparedCreate.attachments;
            }
            delete preparedCreate.attachments;
            preparedCreateParams.push(preparedCreate);
        }
        let preparedUpdateParams = [];
        for (const update of runUpdates ?? []){
            preparedUpdateParams.push(await this.prepareRunCreateOrUpdateInputs(update));
        }
        // require trace_id and dotted_order
        const invalidRunCreate = preparedCreateParams.find((runCreate)=>{
            return runCreate.trace_id === undefined || runCreate.dotted_order === undefined;
        });
        if (invalidRunCreate !== undefined) {
            throw new Error(`Multipart ingest requires "trace_id" and "dotted_order" to be set when creating a run`);
        }
        const invalidRunUpdate = preparedUpdateParams.find((runUpdate)=>{
            return runUpdate.trace_id === undefined || runUpdate.dotted_order === undefined;
        });
        if (invalidRunUpdate !== undefined) {
            throw new Error(`Multipart ingest requires "trace_id" and "dotted_order" to be set when updating a run`);
        }
        // combine post and patch dicts where possible
        if (preparedCreateParams.length > 0 && preparedUpdateParams.length > 0) {
            const createById = preparedCreateParams.reduce((params, run)=>{
                if (!run.id) {
                    return params;
                }
                params[run.id] = run;
                return params;
            }, {});
            const standaloneUpdates = [];
            for (const updateParam of preparedUpdateParams){
                if (updateParam.id !== undefined && createById[updateParam.id]) {
                    createById[updateParam.id] = {
                        ...createById[updateParam.id],
                        ...updateParam
                    };
                } else {
                    standaloneUpdates.push(updateParam);
                }
            }
            preparedCreateParams = Object.values(createById);
            preparedUpdateParams = standaloneUpdates;
        }
        if (preparedCreateParams.length === 0 && preparedUpdateParams.length === 0) {
            return;
        }
        // send the runs in multipart requests
        const accumulatedContext = [];
        const accumulatedParts = [];
        for (const [method, payloads] of [
            [
                "post",
                preparedCreateParams
            ],
            [
                "patch",
                preparedUpdateParams
            ]
        ]){
            for (const originalPayload of payloads){
                // collect fields to be sent as separate parts
                const { inputs, outputs, events, extra, error, serialized, attachments, ...payload } = originalPayload;
                const fields = {
                    inputs,
                    outputs,
                    events,
                    extra,
                    error,
                    serialized
                };
                // encode the main run payload
                const stringifiedPayload = await this._serializeBody(payload, `Serializing for multipart ingestion of run with id: ${payload.id}`);
                accumulatedParts.push({
                    name: `${method}.${payload.id}`,
                    payload: new Blob([
                        stringifiedPayload
                    ], {
                        type: `application/json; length=${stringifiedPayload.length}`
                    })
                });
                // encode the fields we collected
                for (const [key, value] of Object.entries(fields)){
                    if (value === undefined) {
                        continue;
                    }
                    const stringifiedValue = await this._serializeBody(value, `Serializing ${key} for multipart ingestion of run with id: ${payload.id}`);
                    accumulatedParts.push({
                        name: `${method}.${payload.id}.${key}`,
                        payload: new Blob([
                            stringifiedValue
                        ], {
                            type: `application/json; length=${stringifiedValue.length}`
                        })
                    });
                }
                // encode the attachments
                if (payload.id !== undefined) {
                    const attachments = allAttachments[payload.id];
                    if (attachments) {
                        delete allAttachments[payload.id];
                        for (const [name, attachment] of Object.entries(attachments)){
                            let contentType;
                            let content;
                            if (Array.isArray(attachment)) {
                                [contentType, content] = attachment;
                            } else {
                                contentType = attachment.mimeType;
                                content = attachment.data;
                            }
                            // Validate that the attachment name doesn't contain a '.'
                            if (name.includes(".")) {
                                console.warn(`Skipping attachment '${name}' for run ${payload.id}: Invalid attachment name. ` + `Attachment names must not contain periods ('.'). Please rename the attachment and try again.`);
                                continue;
                            }
                            accumulatedParts.push({
                                name: `attachment.${payload.id}.${name}`,
                                payload: new Blob([
                                    content
                                ], {
                                    type: `${contentType}; length=${content.byteLength}`
                                })
                            });
                        }
                    }
                }
                // compute context
                accumulatedContext.push(`trace=${payload.trace_id},id=${payload.id}`);
            }
        }
        await this._sendMultipartRequest(accumulatedParts, accumulatedContext.join("; "), options);
    }
    async _createNodeFetchBody(parts, boundary) {
        // Create multipart form data manually using Blobs
        const chunks = [];
        for (const part of parts){
            // Add field boundary
            chunks.push(new Blob([
                `--${boundary}\r\n`
            ]));
            chunks.push(new Blob([
                `Content-Disposition: form-data; name="${part.name}"\r\n`,
                `Content-Type: ${part.payload.type}\r\n\r\n`
            ]));
            chunks.push(part.payload);
            chunks.push(new Blob([
                "\r\n"
            ]));
        }
        // Add final boundary
        chunks.push(new Blob([
            `--${boundary}--\r\n`
        ]));
        // Combine all chunks into a single Blob
        const body = new Blob(chunks);
        // Convert Blob to ArrayBuffer for compatibility
        const arrayBuffer = await body.arrayBuffer();
        return arrayBuffer;
    }
    async _createMultipartStream(parts, boundary) {
        const encoder = new TextEncoder();
        // Create a ReadableStream for streaming the multipart data
        // Only do special handling if we're using node-fetch
        const stream = new ReadableStream({
            async start (controller) {
                // Helper function to write a chunk to the stream
                const writeChunk = async (chunk)=>{
                    if (typeof chunk === "string") {
                        controller.enqueue(encoder.encode(chunk));
                    } else {
                        controller.enqueue(chunk);
                    }
                };
                // Write each part to the stream
                for (const part of parts){
                    // Write boundary and headers
                    await writeChunk(`--${boundary}\r\n`);
                    await writeChunk(`Content-Disposition: form-data; name="${part.name}"\r\n`);
                    await writeChunk(`Content-Type: ${part.payload.type}\r\n\r\n`);
                    // Write the payload
                    const payloadStream = part.payload.stream();
                    const reader = payloadStream.getReader();
                    try {
                        let result;
                        while(!(result = await reader.read()).done){
                            controller.enqueue(result.value);
                        }
                    } finally{
                        reader.releaseLock();
                    }
                    await writeChunk("\r\n");
                }
                // Write final boundary
                await writeChunk(`--${boundary}--\r\n`);
                controller.close();
            }
        });
        return stream;
    }
    async _sendMultipartRequest(parts, context, options) {
        // Create multipart form data boundary
        const boundary = "----LangSmithFormBoundary" + Math.random().toString(36).slice(2);
        const buildBuffered = ()=>this._createNodeFetchBody(parts, boundary);
        const buildStream = ()=>this._createMultipartStream(parts, boundary);
        const sendWithRetry = async (bodyFactory)=>{
            return this.batchIngestCaller.callWithOptions({
                sizeBytes: options?.sizeBytes
            }, async ()=>{
                const body = await bodyFactory();
                const headers = {
                    ...this._mergedHeaders,
                    "Content-Type": `multipart/form-data; boundary=${boundary}`
                };
                if (options?.apiKey !== undefined) {
                    headers["x-api-key"] = options.apiKey;
                }
                let transformedBody = body;
                if (options?.useGzip && typeof body === "object" && "pipeThrough" in body) {
                    transformedBody = body.pipeThrough(new CompressionStream("gzip"));
                    headers["Content-Encoding"] = "gzip";
                }
                const response = await this._fetch(`${options?.apiUrl ?? this.apiUrl}/runs/multipart`, {
                    method: "POST",
                    headers,
                    body: transformedBody,
                    duplex: "half",
                    signal: AbortSignal.timeout(this.timeout_ms),
                    ...this.fetchOptions
                });
                await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(response, `Failed to send multipart request`, true);
                return response;
            });
        };
        try {
            let res;
            let streamedAttempt = false;
            const shouldStream = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$fetch$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["_shouldStreamForGlobalFetchImplementation"])();
            // attempt stream only if not disabled and not using node-fetch or Bun;
            if (shouldStream && !this.multipartStreamingDisabled && (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getEnv"])() !== "bun") {
                streamedAttempt = true;
                res = await sendWithRetry(buildStream);
            } else {
                res = await sendWithRetry(buildBuffered);
            }
            // if stream fails, fallback to buffered body
            if ((!this.multipartStreamingDisabled || streamedAttempt) && res.status === 422 && (options?.apiUrl ?? this.apiUrl) !== __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$profiles$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["DEFAULT_API_URL"]) {
                console.warn(`Streaming multipart upload to ${options?.apiUrl ?? this.apiUrl}/runs/multipart failed. ` + `This usually means the host does not support chunked uploads. ` + `Retrying with a buffered upload for operation "${context}".`);
                // Disable streaming for future requests
                this.multipartStreamingDisabled = true;
                // retry with fully-buffered body
                res = await sendWithRetry(buildBuffered);
            }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (e) {
            // Re-throw 404 errors so caller can fall back to batch ingest
            if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["isLangSmithNotFoundError"])(e)) {
                throw e;
            }
            console.warn(`${e.message.trim()}\n\nContext: ${context}`);
            if (this.failedTracesDir) {
                const bodyBuffer = await this._createNodeFetchBody(parts, boundary).catch(()=>null);
                if (bodyBuffer) {
                    await Client._writeTraceToFallbackDir(this.failedTracesDir, bodyBuffer, {
                        "Content-Type": `multipart/form-data; boundary=${boundary}`
                    }, "runs/multipart", this.failedTracesMaxBytes);
                }
            }
        }
    }
    async updateRun(runId, run, options) {
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(runId);
        if (run.inputs) {
            run.inputs = await this.processInputs(run.inputs);
        }
        if (run.outputs) {
            run.outputs = await this.processOutputs(run.outputs);
        }
        if (run.extra != null && "metadata" in run.extra) {
            run.extra = {
                ...run.extra,
                metadata: await this.processMetadata(run.extra.metadata)
            };
        }
        if (run.events) {
            run.events = this._filterNewTokenEvents(run.events);
        }
        // TODO: Untangle types
        const data = {
            ...run,
            id: runId
        };
        if (!this._filterForSampling([
            data
        ], true).length) {
            return;
        }
        if (this.autoBatchTracing && data.trace_id !== undefined && data.dotted_order !== undefined) {
            const otelContext = this._cloneCurrentOTELContext();
            if (run.end_time !== undefined && data.parent_run_id === undefined && this.blockOnRootRunFinalization && !this.manualFlushMode) {
                // Trigger batches as soon as a root trace ends and wait to ensure trace finishes
                // in serverless environments.
                await this.processRunOperation({
                    action: "update",
                    item: data,
                    otelContext,
                    apiKey: options?.apiKey,
                    apiUrl: options?.apiUrl
                }).catch(console.error);
                return;
            } else {
                void this.processRunOperation({
                    action: "update",
                    item: data,
                    otelContext,
                    apiKey: options?.apiKey,
                    apiUrl: options?.apiUrl
                }).catch(console.error);
            }
            return;
        }
        const headers = {
            ...this._mergedHeaders,
            "Content-Type": "application/json"
        };
        if (options?.apiKey !== undefined) {
            headers["x-api-key"] = options.apiKey;
        }
        if (options?.workspaceId !== undefined) {
            headers["x-tenant-id"] = options.workspaceId;
        }
        const body = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["serialize"])(run, `Serializing payload to update run with id: ${runId}`);
        await this.caller.call(async ()=>{
            const res = await this._fetch(`${options?.apiUrl ?? this.apiUrl}/runs/${runId}`, {
                method: "PATCH",
                headers,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "update run", true);
            return res;
        });
    }
    async readRun(runId, { loadChildRuns } = {
        loadChildRuns: false
    }) {
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(runId);
        let run = _normalizeRunTimestamps(await this._get(`/runs/${runId}`));
        if (loadChildRuns) {
            run = await this._loadChildRuns(run);
        }
        return run;
    }
    async getRunUrl({ runId, run, projectOpts }) {
        if (run !== undefined) {
            let sessionId;
            if (run.session_id) {
                sessionId = run.session_id;
            } else if (projectOpts?.projectName) {
                sessionId = (await this.readProject({
                    projectName: projectOpts?.projectName
                })).id;
            } else if (projectOpts?.projectId) {
                sessionId = projectOpts?.projectId;
            } else {
                const project = await this.readProject({
                    projectName: (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("PROJECT") || "default"
                });
                sessionId = project.id;
            }
            const tenantId = await this._getTenantId();
            return `${this.getHostUrl()}/o/${tenantId}/projects/p/${sessionId}/r/${run.id}?poll=true`;
        } else if (runId !== undefined) {
            const run_ = await this.readRun(runId);
            if (!run_.app_path) {
                throw new Error(`Run ${runId} has no app_path`);
            }
            const baseUrl = this.getHostUrl();
            return `${baseUrl}${run_.app_path}`;
        } else {
            throw new Error("Must provide either runId or run");
        }
    }
    async _loadChildRuns(run) {
        const childRuns = await toArray(this.listRuns({
            isRoot: false,
            projectId: run.session_id,
            traceId: run.trace_id
        }));
        const treemap = {};
        const runs = {};
        // TODO: make dotted order required when the migration finishes
        childRuns.sort((a, b)=>(a?.dotted_order ?? "").localeCompare(b?.dotted_order ?? ""));
        for (const childRun of childRuns){
            if (childRun.parent_run_id === null || childRun.parent_run_id === undefined) {
                throw new Error(`Child run ${childRun.id} has no parent`);
            }
            if (childRun.dotted_order?.startsWith(run.dotted_order ?? "") && childRun.id !== run.id) {
                if (!(childRun.parent_run_id in treemap)) {
                    treemap[childRun.parent_run_id] = [];
                }
                treemap[childRun.parent_run_id].push(childRun);
                runs[childRun.id] = childRun;
            }
        }
        run.child_runs = treemap[run.id] || [];
        for(const runId in treemap){
            if (runId !== run.id) {
                runs[runId].child_runs = treemap[runId];
            }
        }
        return run;
    }
    /**
     * List runs from the LangSmith server.
     * @param projectId - The ID of the project to filter by.
     * @param projectName - The name of the project to filter by.
     * @param parentRunId - The ID of the parent run to filter by.
     * @param traceId - The ID of the trace to filter by.
     * @param referenceExampleId - The ID of the reference example to filter by.
     * @param startTime - The start time to filter by.
     * @param isRoot - Indicates whether to only return root runs.
     * @param runType - The run type to filter by.
     * @param error - Indicates whether to filter by error runs.
     * @param id - The ID of the run to filter by.
     * @param query - The query string to filter by.
     * @param filter - The filter string to apply to the run spans.
     * @param traceFilter - The filter string to apply on the root run of the trace.
     * @param treeFilter - The filter string to apply on other runs in the trace.
     * @param limit - The maximum number of runs to retrieve.
     * @returns {AsyncIterable<Run>} - The runs.
     *
     * @example
     * // List all runs in a project
     * const projectRuns = client.listRuns({ projectName: "<your_project>" });
     *
     * @example
     * // List LLM and Chat runs in the last 24 hours
     * const todaysLLMRuns = client.listRuns({
     *   projectName: "<your_project>",
     *   start_time: new Date(Date.now() - 24 * 60 * 60 * 1000),
     *   run_type: "llm",
     * });
     *
     * @example
     * // List traces in a project
     * const rootRuns = client.listRuns({
     *   projectName: "<your_project>",
     *   execution_order: 1,
     * });
     *
     * @example
     * // List runs without errors
     * const correctRuns = client.listRuns({
     *   projectName: "<your_project>",
     *   error: false,
     * });
     *
     * @example
     * // List runs by run ID
     * const runIds = [
     *   "a36092d2-4ad5-4fb4-9c0d-0dba9a2ed836",
     *   "9398e6be-964f-4aa4-8ae9-ad78cd4b7074",
     * ];
     * const selectedRuns = client.listRuns({ run_ids: runIds });
     *
     * @example
     * // List all "chain" type runs that took more than 10 seconds and had `total_tokens` greater than 5000
     * const chainRuns = client.listRuns({
     *   projectName: "<your_project>",
     *   filter: 'and(eq(run_type, "chain"), gt(latency, 10), gt(total_tokens, 5000))',
     * });
     *
     * @example
     * // List all runs called "extractor" whose root of the trace was assigned feedback "user_score" score of 1
     * const goodExtractorRuns = client.listRuns({
     *   projectName: "<your_project>",
     *   filter: 'eq(name, "extractor")',
     *   traceFilter: 'and(eq(feedback_key, "user_score"), eq(feedback_score, 1))',
     * });
     *
     * @example
     * // List all runs that started after a specific timestamp and either have "error" not equal to null or a "Correctness" feedback score equal to 0
     * const complexRuns = client.listRuns({
     *   projectName: "<your_project>",
     *   filter: 'and(gt(start_time, "2023-07-15T12:34:56Z"), or(neq(error, null), and(eq(feedback_key, "Correctness"), eq(feedback_score, 0.0))))',
     * });
     *
     * @example
     * // List all runs where `tags` include "experimental" or "beta" and `latency` is greater than 2 seconds
     * const taggedRuns = client.listRuns({
     *   projectName: "<your_project>",
     *   filter: 'and(or(has(tags, "experimental"), has(tags, "beta")), gt(latency, 2))',
     * });
     */ async *listRuns(props) {
        const { projectId, projectName, parentRunId, traceId, referenceExampleId, startTime, executionOrder, isRoot, runType, error, id, query, filter, traceFilter, treeFilter, limit, select, order } = props;
        let projectIds = [];
        if (projectId) {
            projectIds = Array.isArray(projectId) ? projectId : [
                projectId
            ];
        }
        if (projectName) {
            const projectNames = Array.isArray(projectName) ? projectName : [
                projectName
            ];
            const projectIds_ = await Promise.all(projectNames.map((name)=>this.readProject({
                    projectName: name
                }).then((project)=>project.id)));
            projectIds.push(...projectIds_);
        }
        const default_select = [
            "app_path",
            "completion_cost",
            "completion_tokens",
            "dotted_order",
            "end_time",
            "error",
            "events",
            "extra",
            "feedback_stats",
            "first_token_time",
            "id",
            "inputs",
            "name",
            "outputs",
            "parent_run_id",
            "parent_run_ids",
            "prompt_cost",
            "prompt_tokens",
            "reference_example_id",
            "run_type",
            "session_id",
            "start_time",
            "status",
            "tags",
            "total_cost",
            "total_tokens",
            "trace_id"
        ];
        const body = {
            session: projectIds.length ? projectIds : null,
            run_type: runType,
            reference_example: referenceExampleId,
            query,
            filter,
            trace_filter: traceFilter,
            tree_filter: treeFilter,
            execution_order: executionOrder,
            parent_run: parentRunId,
            start_time: startTime ? startTime.toISOString() : null,
            error,
            id,
            limit,
            trace: traceId,
            select: select ? select : default_select,
            is_root: isRoot,
            order
        };
        if (body.select.includes("child_run_ids")) {
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$warn$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["warnOnce"])("Deprecated: 'child_run_ids' in the listRuns select parameter is deprecated and will be removed in a future version.");
        }
        let runsYielded = 0;
        for await (const runs of this._getCursorPaginatedList("/runs/query", body)){
            const normalized = runs.map(_normalizeRunTimestamps);
            if (limit) {
                if (runsYielded >= limit) {
                    break;
                }
                if (normalized.length + runsYielded > limit) {
                    const newRuns = normalized.slice(0, limit - runsYielded);
                    yield* newRuns;
                    break;
                }
                runsYielded += normalized.length;
                yield* normalized;
            } else {
                yield* normalized;
            }
        }
    }
    async *listGroupRuns(props) {
        const { projectId, projectName, groupBy, filter, startTime, endTime, limit, offset } = props;
        const sessionId = projectId || (await this.readProject({
            projectName
        })).id;
        const baseBody = {
            session_id: sessionId,
            group_by: groupBy,
            filter,
            start_time: startTime ? startTime.toISOString() : null,
            end_time: endTime ? endTime.toISOString() : null,
            limit: Number(limit) || 100
        };
        let currentOffset = Number(offset) || 0;
        const path = "/runs/group";
        const url = `${this.apiUrl}${path}`;
        while(true){
            const currentBody = {
                ...baseBody,
                offset: currentOffset
            };
            // Remove undefined values from the payload
            const filteredPayload = Object.fromEntries(Object.entries(currentBody).filter(([_, value])=>value !== undefined));
            const body = JSON.stringify(filteredPayload);
            const response = await this.caller.call(async ()=>{
                const res = await this._fetch(url, {
                    method: "POST",
                    headers: {
                        ...this._mergedHeaders,
                        "Content-Type": "application/json"
                    },
                    signal: AbortSignal.timeout(this.timeout_ms),
                    ...this.fetchOptions,
                    body
                });
                await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, `Failed to fetch ${path}`);
                return res;
            });
            const items = await response.json();
            const { groups, total } = items;
            if (groups.length === 0) {
                break;
            }
            for (const thread of groups){
                yield thread;
            }
            currentOffset += groups.length;
            if (currentOffset >= total) {
                break;
            }
        }
    }
    async *readThread(props) {
        const { threadId, projectId, projectName, isRoot = true, limit, filter: userFilter, order = "asc" } = props;
        if (!projectId && !projectName) {
            throw new Error("threadId requires projectId or projectName");
        }
        const threadFilter = `eq(thread_id, ${JSON.stringify(threadId)})`;
        const combinedFilter = userFilter ? `and(${threadFilter}, ${userFilter})` : threadFilter;
        yield* this.listRuns({
            projectId: projectId ?? undefined,
            projectName: projectName ?? undefined,
            isRoot,
            limit,
            filter: combinedFilter,
            order
        });
    }
    async listThreads(props) {
        const { projectId, projectName, limit, offset = 0, filter, startTime, isRoot = true } = props;
        if (!projectId && !projectName) {
            throw new Error("Either projectId or projectName must be provided");
        }
        if (projectId && projectName) {
            throw new Error("Provide exactly one of projectId or projectName");
        }
        const sessionId = projectId ?? (await this.readProject({
            projectName: projectName
        })).id;
        const startTimeResolved = startTime ?? new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
        const runSelect = [
            "id",
            "name",
            "status",
            "start_time",
            "end_time",
            "thread_id",
            "trace_id",
            "run_type",
            "error",
            "tags",
            "session_id",
            "parent_run_id",
            "total_tokens",
            "total_cost",
            "dotted_order",
            "reference_example_id",
            "feedback_stats",
            "app_path",
            "completion_cost",
            "completion_tokens",
            "prompt_cost",
            "prompt_tokens",
            "first_token_time"
        ];
        const bodyQuery = {
            session: [
                sessionId
            ],
            is_root: isRoot,
            limit: 100,
            order: "desc",
            select: runSelect,
            start_time: startTimeResolved.toISOString()
        };
        if (filter != null) {
            bodyQuery.filter = filter;
        }
        const threadsMap = new Map();
        for await (const runs of this._getCursorPaginatedList("/runs/query", bodyQuery)){
            for (const raw of runs){
                const run = _normalizeRunTimestamps(raw);
                const tid = run.thread_id;
                if (tid) {
                    const list = threadsMap.get(tid) ?? [];
                    list.push(run);
                    threadsMap.set(tid, list);
                }
            }
        }
        const result = [];
        for (const [threadId, runs] of threadsMap.entries()){
            runs.sort((a, b)=>{
                const aRun = a;
                const bRun = b;
                const aStart = aRun.start_time ?? "";
                const bStart = bRun.start_time ?? "";
                if (aStart !== bStart) return aStart.localeCompare(bStart);
                const aOrder = aRun.dotted_order ?? "";
                const bOrder = bRun.dotted_order ?? "";
                return aOrder.localeCompare(bOrder);
            });
            const startTimes = runs.map((r)=>r.start_time).filter(Boolean);
            const sortedTimes = [
                ...startTimes
            ].sort();
            const minStart = sortedTimes.length ? sortedTimes[0] : "";
            const maxStart = sortedTimes.length ? sortedTimes[sortedTimes.length - 1] : "";
            result.push({
                thread_id: threadId,
                runs,
                count: runs.length,
                filter: "",
                total_tokens: 0,
                total_cost: null,
                min_start_time: minStart,
                max_start_time: maxStart,
                latency_p50: 0,
                latency_p99: 0,
                feedback_stats: null,
                first_inputs: "",
                last_outputs: "",
                last_error: null
            });
        }
        result.sort((a, b)=>{
            const aMax = a.max_start_time ?? "";
            const bMax = b.max_start_time ?? "";
            return bMax.localeCompare(aMax);
        });
        const withOffset = offset > 0 ? result.slice(offset) : result;
        const withLimit = limit !== undefined ? withOffset.slice(0, limit) : withOffset;
        return withLimit;
    }
    async getRunStats({ id, trace, parentRun, runType, projectNames, projectIds, referenceExampleIds, startTime, endTime, error, query, filter, traceFilter, treeFilter, isRoot, dataSourceType }) {
        let projectIds_ = projectIds || [];
        if (projectNames) {
            projectIds_ = [
                ...projectIds || [],
                ...await Promise.all(projectNames.map((name)=>this.readProject({
                        projectName: name
                    }).then((project)=>project.id)))
            ];
        }
        const payload = {
            id,
            trace,
            parent_run: parentRun,
            run_type: runType,
            session: projectIds_,
            reference_example: referenceExampleIds,
            start_time: startTime,
            end_time: endTime,
            error,
            query,
            filter,
            trace_filter: traceFilter,
            tree_filter: treeFilter,
            is_root: isRoot,
            data_source_type: dataSourceType
        };
        // Remove undefined values from the payload
        const filteredPayload = Object.fromEntries(Object.entries(payload).filter(([_, value])=>value !== undefined));
        const body = JSON.stringify(filteredPayload);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/runs/stats`, {
                method: "POST",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "get run stats");
            return res;
        });
        const result = await response.json();
        return result;
    }
    async shareRun(runId, { shareId } = {}) {
        const data = {
            run_id: runId,
            share_token: shareId || __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v4$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__default__as__v4$3e$__["v4"]()
        };
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(runId);
        const body = JSON.stringify(data);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/runs/${runId}/share`, {
                method: "PUT",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "share run");
            return res;
        });
        const result = await response.json();
        if (result === null || !("share_token" in result)) {
            throw new Error("Invalid response from server");
        }
        return `${this.getHostUrl()}/public/${result["share_token"]}/r`;
    }
    async unshareRun(runId) {
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(runId);
        await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/runs/${runId}/share`, {
                method: "DELETE",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "unshare run", true);
            return res;
        });
    }
    async readRunSharedLink(runId) {
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(runId);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/runs/${runId}/share`, {
                method: "GET",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "read run shared link");
            return res;
        });
        const result = await response.json();
        if (result === null || !("share_token" in result)) {
            return undefined;
        }
        return `${this.getHostUrl()}/public/${result["share_token"]}/r`;
    }
    async listSharedRuns(shareToken, { runIds } = {}) {
        const queryParams = new URLSearchParams({
            share_token: shareToken
        });
        if (runIds !== undefined) {
            for (const runId of runIds){
                queryParams.append("id", runId);
            }
        }
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(shareToken);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/public/${shareToken}/runs${queryParams}`, {
                method: "GET",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "list shared runs");
            return res;
        });
        const runs = await response.json();
        return runs.map(_normalizeRunTimestamps);
    }
    async readDatasetSharedSchema(datasetId, datasetName) {
        if (!datasetId && !datasetName) {
            throw new Error("Either datasetId or datasetName must be given");
        }
        if (!datasetId) {
            const dataset = await this.readDataset({
                datasetName
            });
            datasetId = dataset.id;
        }
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(datasetId);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/datasets/${datasetId}/share`, {
                method: "GET",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "read dataset shared schema");
            return res;
        });
        const shareSchema = await response.json();
        shareSchema.url = `${this.getHostUrl()}/public/${shareSchema.share_token}/d`;
        return shareSchema;
    }
    async shareDataset(datasetId, datasetName) {
        if (!datasetId && !datasetName) {
            throw new Error("Either datasetId or datasetName must be given");
        }
        if (!datasetId) {
            const dataset = await this.readDataset({
                datasetName
            });
            datasetId = dataset.id;
        }
        const data = {
            dataset_id: datasetId
        };
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(datasetId);
        const body = JSON.stringify(data);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/datasets/${datasetId}/share`, {
                method: "PUT",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "share dataset");
            return res;
        });
        const shareSchema = await response.json();
        shareSchema.url = `${this.getHostUrl()}/public/${shareSchema.share_token}/d`;
        return shareSchema;
    }
    async unshareDataset(datasetId) {
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(datasetId);
        await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/datasets/${datasetId}/share`, {
                method: "DELETE",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "unshare dataset", true);
            return res;
        });
    }
    async readSharedDataset(shareToken) {
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(shareToken);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/public/${shareToken}/datasets`, {
                method: "GET",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "read shared dataset");
            return res;
        });
        const dataset = await response.json();
        return dataset;
    }
    /**
     * Get shared examples.
     *
     * @param {string} shareToken The share token to get examples for. A share token is the UUID (or LangSmith URL, including UUID) generated when explicitly marking an example as public.
     * @param {Object} [options] Additional options for listing the examples.
     * @param {string[] | undefined} [options.exampleIds] A list of example IDs to filter by.
     * @returns {Promise<Example[]>} The shared examples.
     */ async listSharedExamples(shareToken, options) {
        const params = {};
        if (options?.exampleIds) {
            params.id = options.exampleIds;
        }
        const urlParams = new URLSearchParams();
        Object.entries(params).forEach(([key, value])=>{
            if (Array.isArray(value)) {
                value.forEach((v)=>urlParams.append(key, v));
            } else {
                urlParams.append(key, value);
            }
        });
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/public/${shareToken}/examples?${urlParams.toString()}`, {
                method: "GET",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "list shared examples");
            return res;
        });
        const result = await response.json();
        if (!response.ok) {
            if ("detail" in result) {
                throw new Error(`Failed to list shared examples.\nStatus: ${response.status}\nMessage: ${Array.isArray(result.detail) ? result.detail.join("\n") : "Unspecified error"}`);
            }
            throw new Error(`Failed to list shared examples: ${response.status} ${response.statusText}`);
        }
        return result.map((example)=>({
                ...example,
                _hostUrl: this.getHostUrl()
            }));
    }
    async createProject({ projectName, description = null, metadata = null, upsert = false, projectExtra = null, referenceDatasetId = null }) {
        const upsert_ = upsert ? `?upsert=true` : "";
        const endpoint = `${this.apiUrl}/sessions${upsert_}`;
        const extra = projectExtra || {};
        if (metadata) {
            extra["metadata"] = metadata;
        }
        const body = {
            name: projectName,
            extra,
            description
        };
        if (referenceDatasetId !== null) {
            body["reference_dataset_id"] = referenceDatasetId;
        }
        const serializedBody = JSON.stringify(body);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(endpoint, {
                method: "POST",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body: serializedBody
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "create project");
            return res;
        });
        const result = await response.json();
        return result;
    }
    async updateProject(projectId, { name = null, description = null, metadata = null, projectExtra = null, endTime = null }) {
        const endpoint = `${this.apiUrl}/sessions/${projectId}`;
        let extra = projectExtra;
        if (metadata) {
            extra = {
                ...extra || {},
                metadata
            };
        }
        const body = JSON.stringify({
            name,
            extra,
            description,
            end_time: endTime ? new Date(endTime).toISOString() : null
        });
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(endpoint, {
                method: "PATCH",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "update project");
            return res;
        });
        const result = await response.json();
        return result;
    }
    async hasProject({ projectId, projectName }) {
        // TODO: Add a head request
        let path = "/sessions";
        const params = new URLSearchParams();
        if (projectId !== undefined && projectName !== undefined) {
            throw new Error("Must provide either projectName or projectId, not both");
        } else if (projectId !== undefined) {
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(projectId);
            path += `/${projectId}`;
        } else if (projectName !== undefined) {
            params.append("name", projectName);
        } else {
            throw new Error("Must provide projectName or projectId");
        }
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}${path}?${params}`, {
                method: "GET",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "has project");
            return res;
        });
        // consume the response body to release the connection
        // https://undici.nodejs.org/#/?id=garbage-collection
        try {
            const result = await response.json();
            if (!response.ok) {
                return false;
            }
            // If it's OK and we're querying by name, need to check the list is not empty
            if (Array.isArray(result)) {
                return result.length > 0;
            }
            // projectId querying
            return true;
        } catch (_e) {
            return false;
        }
    }
    async readProject({ projectId, projectName, includeStats }) {
        let path = "/sessions";
        const params = new URLSearchParams();
        if (projectId !== undefined && projectName !== undefined) {
            throw new Error("Must provide either projectName or projectId, not both");
        } else if (projectId !== undefined) {
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(projectId);
            path += `/${projectId}`;
        } else if (projectName !== undefined) {
            params.append("name", projectName);
        } else {
            throw new Error("Must provide projectName or projectId");
        }
        if (includeStats !== undefined) {
            params.append("include_stats", includeStats.toString());
        }
        const response = await this._get(path, params);
        let result;
        if (Array.isArray(response)) {
            if (response.length === 0) {
                throw new Error(`Project[id=${projectId}, name=${projectName}] not found`);
            }
            result = response[0];
        } else {
            result = response;
        }
        return result;
    }
    async getProjectUrl({ projectId, projectName }) {
        if (projectId === undefined && projectName === undefined) {
            throw new Error("Must provide either projectName or projectId");
        }
        const project = await this.readProject({
            projectId,
            projectName
        });
        const tenantId = await this._getTenantId();
        return `${this.getHostUrl()}/o/${tenantId}/projects/p/${project.id}`;
    }
    async getDatasetUrl({ datasetId, datasetName }) {
        if (datasetId === undefined && datasetName === undefined) {
            throw new Error("Must provide either datasetName or datasetId");
        }
        const dataset = await this.readDataset({
            datasetId,
            datasetName
        });
        const tenantId = await this._getTenantId();
        return `${this.getHostUrl()}/o/${tenantId}/datasets/${dataset.id}`;
    }
    async _getTenantId() {
        if (this._tenantId !== null) {
            return this._tenantId;
        }
        const queryParams = new URLSearchParams({
            limit: "1"
        });
        for await (const projects of this._getPaginated("/sessions", queryParams)){
            this._tenantId = projects[0].tenant_id;
            return projects[0].tenant_id;
        }
        throw new Error("No projects found to resolve tenant.");
    }
    async *listProjects({ projectIds, name, nameContains, referenceDatasetId, referenceDatasetName, includeStats, datasetVersion, referenceFree, metadata } = {}) {
        const params = new URLSearchParams();
        if (projectIds !== undefined) {
            for (const projectId of projectIds){
                params.append("id", projectId);
            }
        }
        if (name !== undefined) {
            params.append("name", name);
        }
        if (nameContains !== undefined) {
            params.append("name_contains", nameContains);
        }
        if (referenceDatasetId !== undefined) {
            params.append("reference_dataset", referenceDatasetId);
        } else if (referenceDatasetName !== undefined) {
            const dataset = await this.readDataset({
                datasetName: referenceDatasetName
            });
            params.append("reference_dataset", dataset.id);
        }
        if (includeStats !== undefined) {
            params.append("include_stats", includeStats.toString());
        }
        if (datasetVersion !== undefined) {
            params.append("dataset_version", datasetVersion);
        }
        if (referenceFree !== undefined) {
            params.append("reference_free", referenceFree.toString());
        }
        if (metadata !== undefined) {
            params.append("metadata", JSON.stringify(metadata));
        }
        for await (const projects of this._getPaginated("/sessions", params)){
            yield* projects;
        }
    }
    async deleteProject({ projectId, projectName }) {
        let projectId_;
        if (projectId === undefined && projectName === undefined) {
            throw new Error("Must provide projectName or projectId");
        } else if (projectId !== undefined && projectName !== undefined) {
            throw new Error("Must provide either projectName or projectId, not both");
        } else if (projectId === undefined) {
            projectId_ = (await this.readProject({
                projectName
            })).id;
        } else {
            projectId_ = projectId;
        }
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(projectId_);
        await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/sessions/${projectId_}`, {
                method: "DELETE",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, `delete session ${projectId_} (${projectName})`, true);
            return res;
        });
    }
    async uploadCsv({ csvFile, fileName, inputKeys, outputKeys, description, dataType, name }) {
        const url = `${this.apiUrl}/datasets/upload`;
        const formData = new FormData();
        const csvBlob = new Blob([
            csvFile
        ], {
            type: "text/csv"
        });
        formData.append("file", csvBlob, fileName);
        inputKeys.forEach((key)=>{
            formData.append("input_keys", key);
        });
        outputKeys.forEach((key)=>{
            formData.append("output_keys", key);
        });
        if (description) {
            formData.append("description", description);
        }
        if (dataType) {
            formData.append("data_type", dataType);
        }
        if (name) {
            formData.append("name", name);
        }
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(url, {
                method: "POST",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body: formData
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "upload CSV");
            return res;
        });
        const result = await response.json();
        return result;
    }
    async createDataset(name, { description, dataType, inputsSchema, outputsSchema, metadata } = {}) {
        const body = {
            name,
            description,
            extra: {
                source: "sdk",
                ...metadata ? {
                    metadata
                } : {}
            }
        };
        if (dataType) {
            body.data_type = dataType;
        }
        if (inputsSchema) {
            body.inputs_schema_definition = inputsSchema;
        }
        if (outputsSchema) {
            body.outputs_schema_definition = outputsSchema;
        }
        const serializedBody = JSON.stringify(body);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/datasets`, {
                method: "POST",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body: serializedBody
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "create dataset");
            return res;
        });
        const result = await response.json();
        return result;
    }
    async readDataset({ datasetId, datasetName }) {
        let path = "/datasets";
        // limit to 1 result
        const params = new URLSearchParams({
            limit: "1"
        });
        if (datasetId && datasetName) {
            throw new Error("Must provide either datasetName or datasetId, not both");
        } else if (datasetId) {
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(datasetId);
            path += `/${datasetId}`;
        } else if (datasetName) {
            params.append("name", datasetName);
        } else {
            throw new Error("Must provide datasetName or datasetId");
        }
        const response = await this._get(path, params);
        let result;
        if (Array.isArray(response)) {
            if (response.length === 0) {
                throw new Error(`Dataset[id=${datasetId}, name=${datasetName}] not found`);
            }
            result = response[0];
        } else {
            result = response;
        }
        return result;
    }
    async hasDataset({ datasetId, datasetName }) {
        try {
            await this.readDataset({
                datasetId,
                datasetName
            });
            return true;
        } catch (e) {
            if (// eslint-disable-next-line no-instanceof/no-instanceof
            e instanceof Error && e.message.toLocaleLowerCase().includes("not found")) {
                return false;
            }
            throw e;
        }
    }
    async diffDatasetVersions({ datasetId, datasetName, fromVersion, toVersion }) {
        let datasetId_ = datasetId;
        if (datasetId_ === undefined && datasetName === undefined) {
            throw new Error("Must provide either datasetName or datasetId");
        } else if (datasetId_ !== undefined && datasetName !== undefined) {
            throw new Error("Must provide either datasetName or datasetId, not both");
        } else if (datasetId_ === undefined) {
            const dataset = await this.readDataset({
                datasetName
            });
            datasetId_ = dataset.id;
        }
        const urlParams = new URLSearchParams({
            from_version: typeof fromVersion === "string" ? fromVersion : fromVersion.toISOString(),
            to_version: typeof toVersion === "string" ? toVersion : toVersion.toISOString()
        });
        const response = await this._get(`/datasets/${datasetId_}/versions/diff`, urlParams);
        return response;
    }
    async readDatasetOpenaiFinetuning({ datasetId, datasetName }) {
        const path = "/datasets";
        if (datasetId !== undefined) {
        // do nothing
        } else if (datasetName !== undefined) {
            datasetId = (await this.readDataset({
                datasetName
            })).id;
        } else {
            throw new Error("Must provide either datasetName or datasetId");
        }
        const response = await this._getResponse(`${path}/${datasetId}/openai_ft`);
        const datasetText = await response.text();
        const dataset = datasetText.trim().split("\n").map((line)=>JSON.parse(line));
        return dataset;
    }
    async *listDatasets({ limit = 100, offset = 0, datasetIds, datasetName, datasetNameContains, metadata } = {}) {
        const path = "/datasets";
        const params = new URLSearchParams({
            limit: limit.toString(),
            offset: offset.toString()
        });
        if (datasetIds !== undefined) {
            for (const id_ of datasetIds){
                params.append("id", id_);
            }
        }
        if (datasetName !== undefined) {
            params.append("name", datasetName);
        }
        if (datasetNameContains !== undefined) {
            params.append("name_contains", datasetNameContains);
        }
        if (metadata !== undefined) {
            params.append("metadata", JSON.stringify(metadata));
        }
        for await (const datasets of this._getPaginated(path, params)){
            yield* datasets;
        }
    }
    /**
     * Update a dataset
     * @param props The dataset details to update
     * @returns The updated dataset
     */ async updateDataset(props) {
        const { datasetId, datasetName, ...update } = props;
        if (!datasetId && !datasetName) {
            throw new Error("Must provide either datasetName or datasetId");
        }
        const _datasetId = datasetId ?? (await this.readDataset({
            datasetName
        })).id;
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(_datasetId);
        const body = JSON.stringify(update);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/datasets/${_datasetId}`, {
                method: "PATCH",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "update dataset");
            return res;
        });
        return await response.json();
    }
    /**
     * Updates a tag on a dataset.
     *
     * If the tag is already assigned to a different version of this dataset,
     * the tag will be moved to the new version. The as_of parameter is used to
     * determine which version of the dataset to apply the new tags to.
     *
     * It must be an exact version of the dataset to succeed. You can
     * use the "readDatasetVersion" method to find the exact version
     * to apply the tags to.
     * @param params.datasetId The ID of the dataset to update. Must be provided if "datasetName" is not provided.
     * @param params.datasetName The name of the dataset to update. Must be provided if "datasetId" is not provided.
     * @param params.asOf The timestamp of the dataset to apply the new tags to.
     * @param params.tag The new tag to apply to the dataset.
     */ async updateDatasetTag(props) {
        const { datasetId, datasetName, asOf, tag } = props;
        if (!datasetId && !datasetName) {
            throw new Error("Must provide either datasetName or datasetId");
        }
        const _datasetId = datasetId ?? (await this.readDataset({
            datasetName
        })).id;
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(_datasetId);
        const body = JSON.stringify({
            as_of: typeof asOf === "string" ? asOf : asOf.toISOString(),
            tag
        });
        await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/datasets/${_datasetId}/tags`, {
                method: "PUT",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "update dataset tags", true);
            return res;
        });
    }
    async deleteDataset({ datasetId, datasetName }) {
        let path = "/datasets";
        let datasetId_ = datasetId;
        if (datasetId !== undefined && datasetName !== undefined) {
            throw new Error("Must provide either datasetName or datasetId, not both");
        } else if (datasetName !== undefined) {
            const dataset = await this.readDataset({
                datasetName
            });
            datasetId_ = dataset.id;
        }
        if (datasetId_ !== undefined) {
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(datasetId_);
            path += `/${datasetId_}`;
        } else {
            throw new Error("Must provide datasetName or datasetId");
        }
        await this.caller.call(async ()=>{
            const res = await this._fetch(this.apiUrl + path, {
                method: "DELETE",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, `delete ${path}`, true);
            return res;
        });
    }
    async createExample(inputsOrUpdate, outputs, options) {
        if (isExampleCreate(inputsOrUpdate)) {
            if (outputs !== undefined || options !== undefined) {
                throw new Error("Cannot provide outputs or options when using ExampleCreate object");
            }
        }
        let datasetId_ = outputs ? options?.datasetId : inputsOrUpdate.dataset_id;
        const datasetName_ = outputs ? options?.datasetName : inputsOrUpdate.dataset_name;
        if (datasetId_ === undefined && datasetName_ === undefined) {
            throw new Error("Must provide either datasetName or datasetId");
        } else if (datasetId_ !== undefined && datasetName_ !== undefined) {
            throw new Error("Must provide either datasetName or datasetId, not both");
        } else if (datasetId_ === undefined) {
            const dataset = await this.readDataset({
                datasetName: datasetName_
            });
            datasetId_ = dataset.id;
        }
        const createdAt_ = (outputs ? options?.createdAt : inputsOrUpdate.created_at) || new Date();
        let data;
        if (!isExampleCreate(inputsOrUpdate)) {
            data = {
                inputs: inputsOrUpdate,
                outputs,
                created_at: createdAt_?.toISOString(),
                id: options?.exampleId,
                metadata: options?.metadata,
                split: options?.split,
                source_run_id: options?.sourceRunId,
                use_source_run_io: options?.useSourceRunIO,
                use_source_run_attachments: options?.useSourceRunAttachments,
                attachments: options?.attachments
            };
        } else {
            data = inputsOrUpdate;
        }
        const response = await this._uploadExamplesMultipart(datasetId_, [
            data
        ]);
        const example = await this.readExample(response.example_ids?.[0] ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v4$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__default__as__v4$3e$__["v4"]());
        return example;
    }
    async createExamples(propsOrUploads) {
        if (Array.isArray(propsOrUploads)) {
            if (propsOrUploads.length === 0) {
                return [];
            }
            const uploads = propsOrUploads;
            let datasetId_ = uploads[0].dataset_id;
            const datasetName_ = uploads[0].dataset_name;
            if (datasetId_ === undefined && datasetName_ === undefined) {
                throw new Error("Must provide either datasetName or datasetId");
            } else if (datasetId_ !== undefined && datasetName_ !== undefined) {
                throw new Error("Must provide either datasetName or datasetId, not both");
            } else if (datasetId_ === undefined) {
                const dataset = await this.readDataset({
                    datasetName: datasetName_
                });
                datasetId_ = dataset.id;
            }
            const response = await this._uploadExamplesMultipart(datasetId_, uploads);
            const examples = await Promise.all(response.example_ids.map((id)=>this.readExample(id)));
            return examples;
        }
        const { inputs, outputs, metadata, splits, sourceRunIds, useSourceRunIOs, useSourceRunAttachments, attachments, exampleIds, datasetId, datasetName } = propsOrUploads;
        if (inputs === undefined) {
            throw new Error("Must provide inputs when using legacy parameters");
        }
        let datasetId_ = datasetId;
        const datasetName_ = datasetName;
        if (datasetId_ === undefined && datasetName_ === undefined) {
            throw new Error("Must provide either datasetName or datasetId");
        } else if (datasetId_ !== undefined && datasetName_ !== undefined) {
            throw new Error("Must provide either datasetName or datasetId, not both");
        } else if (datasetId_ === undefined) {
            const dataset = await this.readDataset({
                datasetName: datasetName_
            });
            datasetId_ = dataset.id;
        }
        const formattedExamples = inputs.map((input, idx)=>{
            return {
                dataset_id: datasetId_,
                inputs: input,
                outputs: outputs?.[idx],
                metadata: metadata?.[idx],
                split: splits?.[idx],
                id: exampleIds?.[idx],
                attachments: attachments?.[idx],
                source_run_id: sourceRunIds?.[idx],
                use_source_run_io: useSourceRunIOs?.[idx],
                use_source_run_attachments: useSourceRunAttachments?.[idx]
            };
        });
        const response = await this._uploadExamplesMultipart(datasetId_, formattedExamples);
        const examples = await Promise.all(response.example_ids.map((id)=>this.readExample(id)));
        return examples;
    }
    async createLLMExample(input, generation, options) {
        return this.createExample({
            input
        }, {
            output: generation
        }, options);
    }
    async createChatExample(input, generations, options) {
        const finalInput = input.map((message)=>{
            if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$messages$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["isLangChainMessage"])(message)) {
                return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$messages$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["convertLangChainMessageToExample"])(message);
            }
            return message;
        });
        const finalOutput = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$messages$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["isLangChainMessage"])(generations) ? (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$messages$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["convertLangChainMessageToExample"])(generations) : generations;
        return this.createExample({
            input: finalInput
        }, {
            output: finalOutput
        }, options);
    }
    async readExample(exampleId) {
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(exampleId);
        const path = `/examples/${exampleId}`;
        const rawExample = await this._get(path);
        const { attachment_urls, ...rest } = rawExample;
        const example = rest;
        if (attachment_urls) {
            example.attachments = Object.entries(attachment_urls).reduce((acc, [key, value])=>{
                acc[key.slice("attachment.".length)] = {
                    presigned_url: value.presigned_url,
                    mime_type: value.mime_type
                };
                return acc;
            }, {});
        }
        return example;
    }
    async *listExamples({ datasetId, datasetName, exampleIds, asOf, splits, inlineS3Urls, metadata, limit, offset, filter, includeAttachments } = {}) {
        let datasetId_;
        if (datasetId !== undefined && datasetName !== undefined) {
            throw new Error("Must provide either datasetName or datasetId, not both");
        } else if (datasetId !== undefined) {
            datasetId_ = datasetId;
        } else if (datasetName !== undefined) {
            const dataset = await this.readDataset({
                datasetName
            });
            datasetId_ = dataset.id;
        } else {
            throw new Error("Must provide a datasetName or datasetId");
        }
        const params = new URLSearchParams({
            dataset: datasetId_
        });
        const dataset_version = asOf ? typeof asOf === "string" ? asOf : asOf?.toISOString() : undefined;
        if (dataset_version) {
            params.append("as_of", dataset_version);
        }
        const inlineS3Urls_ = inlineS3Urls ?? true;
        params.append("inline_s3_urls", inlineS3Urls_.toString());
        if (exampleIds !== undefined) {
            for (const id_ of exampleIds){
                params.append("id", id_);
            }
        }
        if (splits !== undefined) {
            for (const split of splits){
                params.append("splits", split);
            }
        }
        if (metadata !== undefined) {
            const serializedMetadata = JSON.stringify(metadata);
            params.append("metadata", serializedMetadata);
        }
        if (limit !== undefined) {
            params.append("limit", limit.toString());
        }
        if (offset !== undefined) {
            params.append("offset", offset.toString());
        }
        if (filter !== undefined) {
            params.append("filter", filter);
        }
        if (includeAttachments === true) {
            [
                "attachment_urls",
                "outputs",
                "metadata"
            ].forEach((field)=>params.append("select", field));
        }
        let i = 0;
        for await (const rawExamples of this._getPaginated("/examples", params)){
            for (const rawExample of rawExamples){
                const { attachment_urls, ...rest } = rawExample;
                const example = rest;
                if (attachment_urls) {
                    example.attachments = Object.entries(attachment_urls).reduce((acc, [key, value])=>{
                        acc[key.slice("attachment.".length)] = {
                            presigned_url: value.presigned_url,
                            mime_type: value.mime_type || undefined
                        };
                        return acc;
                    }, {});
                }
                yield example;
                i++;
            }
            if (limit !== undefined && i >= limit) {
                break;
            }
        }
    }
    async deleteExample(exampleId) {
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(exampleId);
        const path = `/examples/${exampleId}`;
        await this.caller.call(async ()=>{
            const res = await this._fetch(this.apiUrl + path, {
                method: "DELETE",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, `delete ${path}`, true);
            return res;
        });
    }
    /**
     * Delete multiple examples by ID.
     * @param exampleIds - The IDs of the examples to delete
     * @param options - Optional settings for deletion
     * @param options.hardDelete - If true, permanently delete examples. If false (default), soft delete them.
     */ async deleteExamples(exampleIds, options) {
        // Validate all UUIDs
        exampleIds.forEach((id)=>(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(id));
        if (options?.hardDelete) {
            // Hard delete uses POST to a different platform endpoint
            const path = this._getPlatformEndpointPath("datasets/examples/delete");
            await this.caller.call(async ()=>{
                const res = await this._fetch(`${this.apiUrl}${path}`, {
                    method: "POST",
                    headers: {
                        ...this._mergedHeaders,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        example_ids: exampleIds,
                        hard_delete: true
                    }),
                    signal: AbortSignal.timeout(this.timeout_ms),
                    ...this.fetchOptions
                });
                await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "hard delete examples", true);
                return res;
            });
        } else {
            // Soft delete uses DELETE with query params
            const params = new URLSearchParams();
            exampleIds.forEach((id)=>params.append("example_ids", id));
            await this.caller.call(async ()=>{
                const res = await this._fetch(`${this.apiUrl}/examples?${params.toString()}`, {
                    method: "DELETE",
                    headers: this._mergedHeaders,
                    signal: AbortSignal.timeout(this.timeout_ms),
                    ...this.fetchOptions
                });
                await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "delete examples", true);
                return res;
            });
        }
    }
    async updateExample(exampleIdOrUpdate, update) {
        let exampleId;
        if (update) {
            exampleId = exampleIdOrUpdate;
        } else {
            exampleId = exampleIdOrUpdate.id;
        }
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(exampleId);
        let updateToUse;
        if (update) {
            updateToUse = {
                id: exampleId,
                ...update
            };
        } else {
            updateToUse = exampleIdOrUpdate;
        }
        let datasetId;
        if (updateToUse.dataset_id !== undefined) {
            datasetId = updateToUse.dataset_id;
        } else {
            const example = await this.readExample(exampleId);
            datasetId = example.dataset_id;
        }
        return this._updateExamplesMultipart(datasetId, [
            updateToUse
        ]);
    }
    async updateExamples(update) {
        // We will naively get dataset id from first example and assume it works for all
        let datasetId;
        if (update[0].dataset_id === undefined) {
            const example = await this.readExample(update[0].id);
            datasetId = example.dataset_id;
        } else {
            datasetId = update[0].dataset_id;
        }
        return this._updateExamplesMultipart(datasetId, update);
    }
    /**
     * Get dataset version by closest date or exact tag.
     *
     * Use this to resolve the nearest version to a given timestamp or for a given tag.
     *
     * @param options The options for getting the dataset version
     * @param options.datasetId The ID of the dataset
     * @param options.datasetName The name of the dataset
     * @param options.asOf The timestamp of the dataset to retrieve
     * @param options.tag The tag of the dataset to retrieve
     * @returns The dataset version
     */ async readDatasetVersion({ datasetId, datasetName, asOf, tag }) {
        let resolvedDatasetId;
        if (!datasetId) {
            const dataset = await this.readDataset({
                datasetName
            });
            resolvedDatasetId = dataset.id;
        } else {
            resolvedDatasetId = datasetId;
        }
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(resolvedDatasetId);
        if (asOf && tag || !asOf && !tag) {
            throw new Error("Exactly one of asOf and tag must be specified.");
        }
        const params = new URLSearchParams();
        if (asOf !== undefined) {
            params.append("as_of", typeof asOf === "string" ? asOf : asOf.toISOString());
        }
        if (tag !== undefined) {
            params.append("tag", tag);
        }
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/datasets/${resolvedDatasetId}/version?${params.toString()}`, {
                method: "GET",
                headers: {
                    ...this._mergedHeaders
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "read dataset version");
            return res;
        });
        return await response.json();
    }
    async listDatasetSplits({ datasetId, datasetName, asOf }) {
        let datasetId_;
        if (datasetId === undefined && datasetName === undefined) {
            throw new Error("Must provide dataset name or ID");
        } else if (datasetId !== undefined && datasetName !== undefined) {
            throw new Error("Must provide either datasetName or datasetId, not both");
        } else if (datasetId === undefined) {
            const dataset = await this.readDataset({
                datasetName
            });
            datasetId_ = dataset.id;
        } else {
            datasetId_ = datasetId;
        }
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(datasetId_);
        const params = new URLSearchParams();
        const dataset_version = asOf ? typeof asOf === "string" ? asOf : asOf?.toISOString() : undefined;
        if (dataset_version) {
            params.append("as_of", dataset_version);
        }
        const response = await this._get(`/datasets/${datasetId_}/splits`, params);
        return response;
    }
    async updateDatasetSplits({ datasetId, datasetName, splitName, exampleIds, remove = false }) {
        let datasetId_;
        if (datasetId === undefined && datasetName === undefined) {
            throw new Error("Must provide dataset name or ID");
        } else if (datasetId !== undefined && datasetName !== undefined) {
            throw new Error("Must provide either datasetName or datasetId, not both");
        } else if (datasetId === undefined) {
            const dataset = await this.readDataset({
                datasetName
            });
            datasetId_ = dataset.id;
        } else {
            datasetId_ = datasetId;
        }
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(datasetId_);
        const data = {
            split_name: splitName,
            examples: exampleIds.map((id)=>{
                (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(id);
                return id;
            }),
            remove
        };
        const body = JSON.stringify(data);
        await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/datasets/${datasetId_}/splits`, {
                method: "PUT",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "update dataset splits", true);
            return res;
        });
    }
    async createFeedback(runId, key, { score, value, correction, comment, sourceInfo, feedbackSourceType = "api", sourceRunId, feedbackId, feedbackConfig, projectId, comparativeExperimentId, sessionId, startTime }) {
        if (!runId && !projectId) {
            throw new Error("One of runId or projectId must be provided");
        }
        if (runId && projectId) {
            throw new Error("Only one of runId or projectId can be provided");
        }
        const feedback_source = {
            type: feedbackSourceType ?? "api",
            metadata: sourceInfo ?? {}
        };
        if (sourceRunId !== undefined && feedback_source?.metadata !== undefined && !feedback_source.metadata["__run"]) {
            feedback_source.metadata["__run"] = {
                run_id: sourceRunId
            };
        }
        if (feedback_source?.metadata !== undefined && feedback_source.metadata["__run"]?.run_id !== undefined) {
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(feedback_source.metadata["__run"].run_id);
        }
        const feedback = {
            id: feedbackId ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v7$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__default__as__v7$3e$__["v7"](),
            run_id: runId,
            key,
            score: _formatFeedbackScore(score),
            value,
            correction,
            comment,
            feedback_source: feedback_source,
            comparative_experiment_id: comparativeExperimentId,
            feedbackConfig,
            session_id: sessionId ?? projectId,
            start_time: startTime
        };
        const body = JSON.stringify(feedback);
        const url = `${this.apiUrl}/feedback`;
        await this.caller.call(async ()=>{
            const res = await this._fetch(url, {
                method: "POST",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "create feedback", true);
            return res;
        });
        return feedback;
    }
    async updateFeedback(feedbackId, { score, value, correction, comment }) {
        const feedbackUpdate = {};
        if (score !== undefined && score !== null) {
            feedbackUpdate["score"] = _formatFeedbackScore(score);
        }
        if (value !== undefined && value !== null) {
            feedbackUpdate["value"] = value;
        }
        if (correction !== undefined && correction !== null) {
            feedbackUpdate["correction"] = correction;
        }
        if (comment !== undefined && comment !== null) {
            feedbackUpdate["comment"] = comment;
        }
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(feedbackId);
        const body = JSON.stringify(feedbackUpdate);
        await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/feedback/${feedbackId}`, {
                method: "PATCH",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "update feedback", true);
            return res;
        });
    }
    async readFeedback(feedbackId) {
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(feedbackId);
        const path = `/feedback/${feedbackId}`;
        const response = await this._get(path);
        return response;
    }
    async deleteFeedback(feedbackId) {
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(feedbackId);
        const path = `/feedback/${feedbackId}`;
        await this.caller.call(async ()=>{
            const res = await this._fetch(this.apiUrl + path, {
                method: "DELETE",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, `delete ${path}`, true);
            return res;
        });
    }
    async *listFeedback({ runIds, feedbackKeys, feedbackSourceTypes } = {}) {
        const queryParams = new URLSearchParams();
        if (runIds) {
            for (const runId of runIds){
                (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(runId);
                queryParams.append("run", runId);
            }
        }
        if (feedbackKeys) {
            for (const key of feedbackKeys){
                queryParams.append("key", key);
            }
        }
        if (feedbackSourceTypes) {
            for (const type of feedbackSourceTypes){
                queryParams.append("source", type);
            }
        }
        for await (const feedbacks of this._getPaginated("/feedback", queryParams)){
            yield* feedbacks;
        }
    }
    /**
     * Creates a presigned feedback token and URL.
     *
     * The token can be used to authorize feedback metrics without
     * needing an API key. This is useful for giving browser-based
     * applications the ability to submit feedback without needing
     * to expose an API key.
     *
     * @param runId The ID of the run.
     * @param feedbackKey The feedback key.
     * @param options Additional options for the token.
     * @param options.expiration The expiration time for the token.
     *
     * @returns A promise that resolves to a FeedbackIngestToken.
     */ async createPresignedFeedbackToken(runId, feedbackKey, { expiration, feedbackConfig } = {}) {
        const body = {
            run_id: runId,
            feedback_key: feedbackKey,
            feedback_config: feedbackConfig
        };
        if (expiration) {
            if (typeof expiration === "string") {
                body["expires_at"] = expiration;
            } else if (expiration?.hours || expiration?.minutes || expiration?.days) {
                body["expires_in"] = expiration;
            }
        } else {
            body["expires_in"] = {
                hours: 3
            };
        }
        const serializedBody = JSON.stringify(body);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/feedback/tokens`, {
                method: "POST",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body: serializedBody
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "create presigned feedback token");
            return res;
        });
        return await response.json();
    }
    async createComparativeExperiment({ name, experimentIds, referenceDatasetId, createdAt, description, metadata, id }) {
        if (experimentIds.length === 0) {
            throw new Error("At least one experiment is required");
        }
        if (!referenceDatasetId) {
            referenceDatasetId = (await this.readProject({
                projectId: experimentIds[0]
            })).reference_dataset_id;
        }
        if (!referenceDatasetId == null) {
            throw new Error("A reference dataset is required");
        }
        const body = {
            id,
            name,
            experiment_ids: experimentIds,
            reference_dataset_id: referenceDatasetId,
            description,
            created_at: (createdAt ?? new Date())?.toISOString(),
            extra: {}
        };
        if (metadata) body.extra["metadata"] = metadata;
        const serializedBody = JSON.stringify(body);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/datasets/comparative`, {
                method: "POST",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body: serializedBody
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "create comparative experiment");
            return res;
        });
        return response.json();
    }
    /**
     * Retrieves a list of presigned feedback tokens for a given run ID.
     * @param runId The ID of the run.
     * @returns An async iterable of FeedbackIngestToken objects.
     */ async *listPresignedFeedbackTokens(runId) {
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(runId);
        const params = new URLSearchParams({
            run_id: runId
        });
        for await (const tokens of this._getPaginated("/feedback/tokens", params)){
            yield* tokens;
        }
    }
    _selectEvalResults(results) {
        let results_;
        if ("results" in results) {
            results_ = results.results;
        } else if (Array.isArray(results)) {
            results_ = results;
        } else {
            results_ = [
                results
            ];
        }
        return results_;
    }
    async _logEvaluationFeedback(evaluatorResponse, run, sourceInfo) {
        const evalResults = this._selectEvalResults(evaluatorResponse);
        const feedbacks = [];
        for (const res of evalResults){
            let sourceInfo_ = sourceInfo || {};
            if (res.evaluatorInfo) {
                sourceInfo_ = {
                    ...res.evaluatorInfo,
                    ...sourceInfo_
                };
            }
            let runId_ = null;
            if (res.targetRunId) {
                runId_ = res.targetRunId;
            } else if (run) {
                runId_ = run.id;
            }
            feedbacks.push(await this.createFeedback(runId_, res.key, {
                score: res.score,
                value: res.value,
                comment: res.comment,
                correction: res.correction,
                sourceInfo: sourceInfo_,
                sourceRunId: res.sourceRunId,
                feedbackConfig: res.feedbackConfig,
                feedbackSourceType: "model",
                sessionId: run?.session_id,
                startTime: run?.start_time
            }));
        }
        return [
            evalResults,
            feedbacks
        ];
    }
    async logEvaluationFeedback(evaluatorResponse, run, sourceInfo) {
        const [results] = await this._logEvaluationFeedback(evaluatorResponse, run, sourceInfo);
        return results;
    }
    /**
     * API for managing feedback configs
     */ /**
     * Create a feedback configuration on the LangSmith API.
     *
     * This upserts: if an identical config already exists, it returns it.
     * If a conflicting config exists for the same key, a 400 error is raised.
     *
     * @param options - The options for creating a feedback config
     * @param options.feedbackKey - The unique key for this feedback config
     * @param options.feedbackConfig - The config specifying type, bounds, and categories
     * @param options.isLowerScoreBetter - Whether a lower score is better
     * @returns The created FeedbackConfigSchema object
     */ async createFeedbackConfig(options) {
        const { feedbackKey, feedbackConfig, isLowerScoreBetter = false } = options;
        const body = {
            feedback_key: feedbackKey,
            feedback_config: feedbackConfig,
            is_lower_score_better: isLowerScoreBetter
        };
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/feedback-configs`, {
                method: "POST",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body: JSON.stringify(body)
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "create feedback config");
            return res;
        });
        return response.json();
    }
    /**
     * List feedback configurations on the LangSmith API.
     * @param options - The options for listing feedback configs
     * @param options.feedbackKeys - Filter by specific feedback keys
     * @param options.nameContains - Filter by name substring
     * @param options.limit - The maximum number of configs to return
     * @returns An async iterator of FeedbackConfigSchema objects
     */ async *listFeedbackConfigs(options = {}) {
        const { feedbackKeys, nameContains, limit } = options;
        const params = new URLSearchParams();
        if (feedbackKeys) {
            feedbackKeys.forEach((key)=>{
                params.append("key", key);
            });
        }
        if (nameContains) params.append("name_contains", nameContains);
        params.append("limit", (limit !== undefined ? Math.min(limit, 100) : 100).toString());
        let count = 0;
        for await (const configs of this._getPaginated("/feedback-configs", params)){
            yield* configs;
            count += configs.length;
            if (limit !== undefined && count >= limit) break;
        }
    }
    /**
     * Update a feedback configuration on the LangSmith API.
     * @param feedbackKey - The key of the feedback config to update
     * @param options - The options for updating the feedback config
     * @param options.feedbackConfig - The new feedback config
     * @param options.isLowerScoreBetter - Whether a lower score is better
     * @returns The updated FeedbackConfigSchema object
     */ async updateFeedbackConfig(feedbackKey, options = {}) {
        const { feedbackConfig, isLowerScoreBetter } = options;
        const body = {
            feedback_key: feedbackKey
        };
        if (feedbackConfig !== undefined) {
            body.feedback_config = feedbackConfig;
        }
        if (isLowerScoreBetter !== undefined) {
            body.is_lower_score_better = isLowerScoreBetter;
        }
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/feedback-configs`, {
                method: "PATCH",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body: JSON.stringify(body)
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "update feedback config");
            return res;
        });
        return response.json();
    }
    /**
     * Delete a feedback configuration on the LangSmith API.
     * @param feedbackKey - The key of the feedback config to delete
     */ async deleteFeedbackConfig(feedbackKey) {
        const params = new URLSearchParams({
            feedback_key: feedbackKey
        });
        await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/feedback-configs?${params}`, {
                method: "DELETE",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "delete feedback config", true);
            return res;
        });
    }
    /**
     * API for managing annotation queues
     */ /**
     * List the annotation queues on the LangSmith API.
     * @param options - The options for listing annotation queues
     * @param options.queueIds - The IDs of the queues to filter by
     * @param options.name - The name of the queue to filter by
     * @param options.nameContains - The substring that the queue name should contain
     * @param options.limit - The maximum number of queues to return
     * @returns An iterator of AnnotationQueue objects
     */ async *listAnnotationQueues(options = {}) {
        const { queueIds, name, nameContains, limit } = options;
        const params = new URLSearchParams();
        if (queueIds) {
            queueIds.forEach((id, i)=>{
                (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(id, `queueIds[${i}]`);
                params.append("ids", id);
            });
        }
        if (name) params.append("name", name);
        if (nameContains) params.append("name_contains", nameContains);
        params.append("limit", (limit !== undefined ? Math.min(limit, 100) : 100).toString());
        let count = 0;
        for await (const queues of this._getPaginated("/annotation-queues", params)){
            yield* queues;
            count++;
            if (limit !== undefined && count >= limit) break;
        }
    }
    /**
     * Create an annotation queue on the LangSmith API.
     * @param options - The options for creating an annotation queue
     * @param options.name - The name of the annotation queue
     * @param options.description - The description of the annotation queue
     * @param options.queueId - The ID of the annotation queue
     * @returns The created AnnotationQueue object
     */ async createAnnotationQueue(options) {
        const { name, description, queueId, rubricInstructions, rubricItems } = options;
        const body = {
            name,
            description,
            id: queueId || __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v4$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__default__as__v4$3e$__["v4"](),
            rubric_instructions: rubricInstructions,
            rubric_items: rubricItems
        };
        const serializedBody = JSON.stringify(Object.fromEntries(Object.entries(body).filter(([_, v])=>v !== undefined)));
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/annotation-queues`, {
                method: "POST",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body: serializedBody
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "create annotation queue");
            return res;
        });
        return response.json();
    }
    /**
     * Read an annotation queue with the specified queue ID.
     * @param queueId - The ID of the annotation queue to read
     * @returns The AnnotationQueueWithDetails object
     */ async readAnnotationQueue(queueId) {
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/annotation-queues/${(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(queueId, "queueId")}`, {
                method: "GET",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "read annotation queue");
            return res;
        });
        return response.json();
    }
    /**
     * Update an annotation queue with the specified queue ID.
     * @param queueId - The ID of the annotation queue to update
     * @param options - The options for updating the annotation queue
     * @param options.name - The new name for the annotation queue
     * @param options.description - The new description for the annotation queue
     */ async updateAnnotationQueue(queueId, options) {
        const { name, description, rubricInstructions, rubricItems } = options;
        const bodyObj = {};
        if (name !== undefined) bodyObj.name = name;
        if (description !== undefined) bodyObj.description = description;
        if (rubricInstructions !== undefined) bodyObj.rubric_instructions = rubricInstructions;
        if (rubricItems !== undefined) bodyObj.rubric_items = rubricItems;
        const body = JSON.stringify(bodyObj);
        await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/annotation-queues/${(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(queueId, "queueId")}`, {
                method: "PATCH",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "update annotation queue", true);
            return res;
        });
    }
    /**
     * Delete an annotation queue with the specified queue ID.
     * @param queueId - The ID of the annotation queue to delete
     */ async deleteAnnotationQueue(queueId) {
        await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/annotation-queues/${(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(queueId, "queueId")}`, {
                method: "DELETE",
                headers: {
                    ...this._mergedHeaders,
                    Accept: "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "delete annotation queue", true);
            return res;
        });
    }
    /**
     * Add runs to an annotation queue with the specified queue ID.
     * @param queueId - The ID of the annotation queue
     * @param runIds - The IDs of the runs to be added to the annotation queue
     */ async addRunsToAnnotationQueue(queueId, runIds) {
        const body = JSON.stringify(runIds.map((id, i)=>(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(id, `runIds[${i}]`).toString()));
        await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/annotation-queues/${(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(queueId, "queueId")}/runs`, {
                method: "POST",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "add runs to annotation queue", true);
            return res;
        });
    }
    /**
     * Get a run from an annotation queue at the specified index.
     * @param queueId - The ID of the annotation queue
     * @param index - The index of the run to retrieve
     * @returns A Promise that resolves to a RunWithAnnotationQueueInfo object
     * @throws {Error} If the run is not found at the given index or for other API-related errors
     */ async getRunFromAnnotationQueue(queueId, index) {
        const baseUrl = `/annotation-queues/${(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(queueId, "queueId")}/run`;
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}${baseUrl}/${index}`, {
                method: "GET",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "get run from annotation queue");
            return res;
        });
        const run = await response.json();
        return _normalizeRunTimestamps(run);
    }
    /**
     * List the runs in an annotation queue.
     * @param queueId - The ID of the annotation queue
     * @param options - The options for listing runs in the annotation queue
     * @param options.status - Filter runs by review status. If omitted, returns
     * runs across all review states.
     * @param options.limit - The maximum number of runs to return
     * @returns An iterator of RunWithAnnotationQueueInfo objects
     */ async *listRunsFromAnnotationQueue(queueId, options = {}) {
        const { status, limit: userLimit } = options;
        const params = new URLSearchParams();
        const limit = userLimit !== undefined && Number.isFinite(userLimit) ? Math.min(userLimit, 100) : 100;
        if (status) params.append("status", status);
        params.append("limit", limit.toString());
        let count = 0;
        const path = `/annotation-queues/${(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(queueId, "queueId")}/runs`;
        for await (const runs of this._getPaginated(path, params)){
            for (const run of runs){
                yield _normalizeRunTimestamps(run);
                count++;
                if (count >= limit) return;
            }
        }
    }
    /**
     * Delete a run from an an annotation queue.
     * @param queueId - The ID of the annotation queue to delete the run from
     * @param queueRunId - The ID of the run to delete from the annotation queue
     */ async deleteRunFromAnnotationQueue(queueId, queueRunId) {
        await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/annotation-queues/${(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(queueId, "queueId")}/runs/${(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(queueRunId, "queueRunId")}`, {
                method: "DELETE",
                headers: {
                    ...this._mergedHeaders,
                    Accept: "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "delete run from annotation queue", true);
            return res;
        });
    }
    /**
     * Get the size of an annotation queue.
     * @param queueId - The ID of the annotation queue
     */ async getSizeFromAnnotationQueue(queueId) {
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/annotation-queues/${(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(queueId, "queueId")}/size`, {
                method: "GET",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "get size from annotation queue");
            return res;
        });
        return response.json();
    }
    async _currentTenantIsOwner(owner) {
        const settings = await this._getSettings();
        return owner == "-" || settings.tenant_handle === owner;
    }
    async _ownerConflictError(action, owner) {
        const settings = await this._getSettings();
        return new Error(`Cannot ${action} for another tenant.\n
      Current tenant: ${settings.tenant_handle}\n
      Requested tenant: ${owner}`);
    }
    async _getLatestCommitHash(promptOwnerAndName) {
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/commits/${promptOwnerAndName}/?limit=${1}&offset=${0}`, {
                method: "GET",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "get latest commit hash");
            return res;
        });
        const json = await response.json();
        if (json.commits.length === 0) {
            return undefined;
        }
        return json.commits[0].commit_hash;
    }
    async _createCommitTags(promptOwnerAndName, commitId, tags) {
        const tagList = typeof tags === "string" ? [
            tags
        ] : tags;
        await Promise.all(tagList.map(async (tag)=>this.caller.call(async ()=>{
                const res = await this._fetch(`${this.apiUrl}/repos/${promptOwnerAndName}/tags`, {
                    method: "POST",
                    headers: {
                        ...this._mergedHeaders,
                        "Content-Type": "application/json"
                    },
                    signal: AbortSignal.timeout(this.timeout_ms),
                    ...this.fetchOptions,
                    body: JSON.stringify({
                        tag_name: tag,
                        commit_id: commitId
                    })
                });
                await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "create commit tag");
                return res;
            })));
    }
    async _likeOrUnlikePrompt(promptIdentifier, like) {
        const [owner, promptName, _] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseHubIdentifier"])(promptIdentifier);
        const body = JSON.stringify({
            like: like
        });
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/likes/${owner}/${promptName}`, {
                method: "POST",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, `${like ? "like" : "unlike"} prompt`);
            return res;
        });
        return response.json();
    }
    async _getPromptUrl(promptIdentifier) {
        const [owner, promptName, commitHash] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseHubIdentifier"])(promptIdentifier);
        if (!await this._currentTenantIsOwner(owner)) {
            if (commitHash !== "latest") {
                return `${this.getHostUrl()}/hub/${owner}/${promptName}/${commitHash.substring(0, 8)}`;
            } else {
                return `${this.getHostUrl()}/hub/${owner}/${promptName}`;
            }
        } else {
            const settings = await this._getSettings();
            if (commitHash !== "latest") {
                return `${this.getHostUrl()}/prompts/${promptName}/${commitHash.substring(0, 8)}?organizationId=${settings.id}`;
            } else {
                return `${this.getHostUrl()}/prompts/${promptName}?organizationId=${settings.id}`;
            }
        }
    }
    /**
     * Check if a prompt exists.
     * @param promptIdentifier - The identifier of the prompt. Can be in the format:
     *   - "promptName" (for private prompts, owner defaults to "-")
     *   - "owner/promptName" (for prompts with explicit owner)
     * @returns A Promise that resolves to true if the prompt exists, false otherwise
     * @example
     * ```typescript
     * // Check if a prompt exists before creating a commit
     * if (await client.promptExists("my-prompt")) {
     *   await client.createCommit("my-prompt", template);
     * } else {
     *   await client.createPrompt("my-prompt");
     * }
     * ```
     */ async promptExists(promptIdentifier) {
        const prompt = await this.getPrompt(promptIdentifier);
        return !!prompt;
    }
    /**
     * Like a prompt.
     * @param promptIdentifier - The identifier of the prompt. Can be in the format:
     *   - "promptName" (for private prompts, owner defaults to "-")
     *   - "owner/promptName" (for prompts with explicit owner)
     * @returns A Promise that resolves to the like response containing the updated like count
     * @example
     * ```typescript
     * // Like a prompt
     * const response = await client.likePrompt("owner/useful-prompt");
     * console.log(`Prompt now has ${response.likes} likes`);
     * ```
     */ async likePrompt(promptIdentifier) {
        return this._likeOrUnlikePrompt(promptIdentifier, true);
    }
    /**
     * Unlike a prompt (remove a previously added like).
     * @param promptIdentifier - The identifier of the prompt. Can be in the format:
     *   - "promptName" (for private prompts, owner defaults to "-")
     *   - "owner/promptName" (for prompts with explicit owner)
     * @returns A Promise that resolves to the like response containing the updated like count
     * @example
     * ```typescript
     * // Unlike a prompt
     * const response = await client.unlikePrompt("owner/useful-prompt");
     * console.log(`Prompt now has ${response.likes} likes`);
     * ```
     */ async unlikePrompt(promptIdentifier) {
        return this._likeOrUnlikePrompt(promptIdentifier, false);
    }
    /**
     * List all commits for a prompt.
     * @param promptIdentifier - The identifier of the prompt. Can be in the format:
     *   - "promptName" (for private prompts, owner defaults to "-")
     *   - "owner/promptName" (for prompts with explicit owner)
     *   - "promptName:commitHash" (commit hash is ignored, all commits are returned)
     * @returns An async iterable iterator of PromptCommit objects
     * @example
     * ```typescript
     * // List commits for a private prompt
     * for await (const commit of client.listCommits("my-prompt")) {
     *   console.log(commit);
     * }
     *
     * // List commits for a prompt with explicit owner
     * for await (const commit of client.listCommits("owner/my-prompt")) {
     *   console.log(commit);
     * }
     * ```
     */ async *listCommits(promptIdentifier) {
        const [owner, promptName, _] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseHubIdentifier"])(promptIdentifier);
        for await (const commits of this._getPaginated(`/commits/${owner}/${promptName}/`, new URLSearchParams(), (res)=>res.commits)){
            yield* commits;
        }
    }
    /**
     * List prompts by filter.
     * @param options - Optional filters for listing prompts
     * @param options.isPublic - Filter by public/private prompts. If undefined, returns all prompts.
     * @param options.isArchived - Filter by archived status. Defaults to false (non-archived prompts only).
     * @param options.sortField - Field to sort by. Defaults to "updated_at".
     * @param options.query - Search query to filter prompts by name or description.
     * @returns An async iterable iterator of Prompt objects
     * @example
     * ```typescript
     * // List all prompts
     * for await (const prompt of client.listPrompts()) {
     *   console.log(prompt);
     * }
     *
     * // List only public prompts
     * for await (const prompt of client.listPrompts({ isPublic: true })) {
     *   console.log(prompt);
     * }
     *
     * // Search for prompts
     * for await (const prompt of client.listPrompts({ query: "translation" })) {
     *   console.log(prompt);
     * }
     * ```
     */ async *listPrompts(options) {
        const params = new URLSearchParams();
        params.append("sort_field", options?.sortField ?? "updated_at");
        params.append("sort_direction", "desc");
        params.append("is_archived", (!!options?.isArchived).toString());
        if (options?.isPublic !== undefined) {
            params.append("is_public", options.isPublic.toString());
        }
        if (options?.query) {
            params.append("query", options.query);
        }
        for await (const prompts of this._getPaginated("/repos", params, (res)=>res.repos)){
            yield* prompts;
        }
    }
    /**
     * Get a prompt by its identifier.
     * @param promptIdentifier - The identifier of the prompt. Can be in the format:
     *   - "promptName" (for private prompts, owner defaults to "-")
     *   - "owner/promptName" (for prompts with explicit owner)
     *   - "promptName:commitHash" (commit hash is ignored, latest version is returned)
     * @returns A Promise that resolves to the Prompt object, or null if not found
     * @example
     * ```typescript
     * // Get a private prompt
     * const prompt = await client.getPrompt("my-prompt");
     *
     * // Get a public prompt
     * const publicPrompt = await client.getPrompt("owner/public-prompt");
     * ```
     */ async getPrompt(promptIdentifier) {
        const [owner, promptName, _] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseHubIdentifier"])(promptIdentifier);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/repos/${owner}/${promptName}`, {
                method: "GET",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            if (res?.status === 404) {
                return null;
            }
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "get prompt");
            return res;
        });
        const result = await response?.json();
        if (result?.repo) {
            return result.repo;
        } else {
            return null;
        }
    }
    /**
     * Create a new prompt.
     * @param promptIdentifier - The identifier for the new prompt. Can be in the format:
     *   - "promptName" (creates a private prompt)
     *   - "owner/promptName" (creates a prompt under a specific owner, must match your tenant)
     * @param options - Optional configuration for the prompt
     * @param options.description - A description of the prompt
     * @param options.readme - Markdown content for the prompt's README
     * @param options.tags - Array of tags to categorize the prompt
     * @param options.isPublic - Whether the prompt should be public. Requires a LangChain Hub handle.
     * @returns A Promise that resolves to the created Prompt object
     * @throws {Error} If creating a public prompt without a LangChain Hub handle, or if owner doesn't match current tenant
     * @example
     * ```typescript
     * // Create a private prompt
     * const prompt = await client.createPrompt("my-new-prompt", {
     *   description: "A prompt for translations",
     *   tags: ["translation", "language"]
     * });
     *
     * // Create a public prompt
     * const publicPrompt = await client.createPrompt("my-public-prompt", {
     *   description: "A public translation prompt",
     *   isPublic: true
     * });
     * ```
     */ async createPrompt(promptIdentifier, options) {
        const settings = await this._getSettings();
        if (options?.isPublic && !settings.tenant_handle) {
            throw new Error(`Cannot create a public prompt without first\n
        creating a LangChain Hub handle.
        You can add a handle by creating a public prompt at:\n
        https://smith.langchain.com/prompts`);
        }
        const [owner, promptName, _] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseHubIdentifier"])(promptIdentifier);
        if (!await this._currentTenantIsOwner(owner)) {
            throw await this._ownerConflictError("create a prompt", owner);
        }
        const data = {
            repo_handle: promptName,
            ...options?.description && {
                description: options.description
            },
            ...options?.readme && {
                readme: options.readme
            },
            ...options?.tags && {
                tags: options.tags
            },
            is_public: !!options?.isPublic
        };
        const body = JSON.stringify(data);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/repos/`, {
                method: "POST",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "create prompt");
            return res;
        });
        const { repo } = await response.json();
        return repo;
    }
    /**
     * Create a new commit for an existing prompt.
     * @param promptIdentifier - The identifier of the prompt. Can be in the format:
     *   - "promptName" (for private prompts, owner defaults to "-")
     *   - "owner/promptName" (for prompts with explicit owner)
     * @param object - The prompt object/manifest to commit (e.g., ChatPromptTemplate, messages array, etc.)
     * @param options - Optional configuration for the commit
     * @param options.parentCommitHash - The parent commit hash. Defaults to "latest" (the most recent commit).
     * @param options.tags - A tag or list of tags to apply to the commit.
     * @param options.description - A description for the commit.
     * @returns A Promise that resolves to the URL of the newly created commit
     * @throws {Error} If the prompt does not exist
     * @example
     * ```typescript
     * import { ChatPromptTemplate } from "@langchain/core/prompts";
     *
     * // Create a commit with a new version of the prompt
     * const template = ChatPromptTemplate.fromMessages([
     *   ["system", "You are a helpful assistant."],
     *   ["human", "{input}"]
     * ]);
     *
     * const commitUrl = await client.createCommit("my-prompt", template);
     * console.log(`Commit created: ${commitUrl}`);
     *
     * // Create a commit with tags
     * const commitUrl2 = await client.createCommit("my-prompt", template, {
     *   tags: ["production", "v1"]
     * });
     * ```
     */ async createCommit(promptIdentifier, object, options) {
        if (!await this.promptExists(promptIdentifier)) {
            throw new Error("Prompt does not exist, you must create it first.");
        }
        const [owner, promptName, _] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseHubIdentifier"])(promptIdentifier);
        const resolvedParentCommitHash = options?.parentCommitHash === "latest" || !options?.parentCommitHash ? await this._getLatestCommitHash(`${owner}/${promptName}`) : options?.parentCommitHash;
        const payload = {
            manifest: JSON.parse(JSON.stringify(object)),
            parent_commit: resolvedParentCommitHash,
            ...options?.description !== undefined && {
                description: options.description
            }
        };
        const body = JSON.stringify(payload);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/commits/${owner}/${promptName}`, {
                method: "POST",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "create commit");
            return res;
        });
        const result = await response.json();
        const commit = result.commit ?? result;
        if (options?.tags) {
            await this._createCommitTags(`${owner}/${promptName}`, commit.id, options.tags);
        }
        return this._getPromptUrl(`${owner}/${promptName}${commit.commit_hash ? `:${commit.commit_hash}` : ""}`);
    }
    /**
     * Update examples with attachments using multipart form data.
     * @param updates List of ExampleUpdateWithAttachments objects to upsert
     * @returns Promise with the update response
     */ async updateExamplesMultipart(datasetId, updates = []) {
        return this._updateExamplesMultipart(datasetId, updates);
    }
    async _updateExamplesMultipart(datasetId, updates = []) {
        if (!await this._getDatasetExamplesMultiPartSupport()) {
            throw new Error("Your LangSmith deployment does not allow using the multipart examples endpoint, please upgrade your deployment to the latest version.");
        }
        const formData = new FormData();
        for (const example of updates){
            const exampleId = example.id;
            // Prepare the main example body
            const exampleBody = {
                ...example.metadata && {
                    metadata: example.metadata
                },
                ...example.split && {
                    split: example.split
                }
            };
            // Add main example data
            const stringifiedExample = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["serialize"])(exampleBody, `Serializing body for example with id: ${exampleId}`);
            const exampleBlob = new Blob([
                stringifiedExample
            ], {
                type: "application/json"
            });
            formData.append(exampleId, exampleBlob);
            // Add inputs if present
            if (example.inputs) {
                const stringifiedInputs = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["serialize"])(example.inputs, `Serializing inputs for example with id: ${exampleId}`);
                const inputsBlob = new Blob([
                    stringifiedInputs
                ], {
                    type: "application/json"
                });
                formData.append(`${exampleId}.inputs`, inputsBlob);
            }
            // Add outputs if present
            if (example.outputs) {
                const stringifiedOutputs = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["serialize"])(example.outputs, `Serializing outputs whle updating example with id: ${exampleId}`);
                const outputsBlob = new Blob([
                    stringifiedOutputs
                ], {
                    type: "application/json"
                });
                formData.append(`${exampleId}.outputs`, outputsBlob);
            }
            // Add attachments if present
            if (example.attachments) {
                for (const [name, attachment] of Object.entries(example.attachments)){
                    let mimeType;
                    let data;
                    if (Array.isArray(attachment)) {
                        [mimeType, data] = attachment;
                    } else {
                        mimeType = attachment.mimeType;
                        data = attachment.data;
                    }
                    const attachmentBlob = new Blob([
                        data
                    ], {
                        type: `${mimeType}; length=${data.byteLength}`
                    });
                    formData.append(`${exampleId}.attachment.${name}`, attachmentBlob);
                }
            }
            if (example.attachments_operations) {
                const stringifiedAttachmentsOperations = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["serialize"])(example.attachments_operations, `Serializing attachments while updating example with id: ${exampleId}`);
                const attachmentsOperationsBlob = new Blob([
                    stringifiedAttachmentsOperations
                ], {
                    type: "application/json"
                });
                formData.append(`${exampleId}.attachments_operations`, attachmentsOperationsBlob);
            }
        }
        const datasetIdToUse = datasetId ?? updates[0]?.dataset_id;
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}${this._getPlatformEndpointPath(`datasets/${datasetIdToUse}/examples`)}`, {
                method: "PATCH",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body: formData
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "update examples");
            return res;
        });
        return response.json();
    }
    /**
     * Upload examples with attachments using multipart form data.
     * @param uploads List of ExampleUploadWithAttachments objects to upload
     * @returns Promise with the upload response
     * @deprecated This method is deprecated and will be removed in future LangSmith versions, please use `createExamples` instead
     */ async uploadExamplesMultipart(datasetId, uploads = []) {
        return this._uploadExamplesMultipart(datasetId, uploads);
    }
    async _uploadExamplesMultipart(datasetId, uploads = []) {
        if (!await this._getDatasetExamplesMultiPartSupport()) {
            throw new Error("Your LangSmith deployment does not allow using the multipart examples endpoint, please upgrade your deployment to the latest version.");
        }
        const formData = new FormData();
        for (const example of uploads){
            const exampleId = (example.id ?? __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v4$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$export__default__as__v4$3e$__["v4"]()).toString();
            // Prepare the main example body
            const exampleBody = {
                created_at: example.created_at,
                ...example.metadata && {
                    metadata: example.metadata
                },
                ...example.split && {
                    split: example.split
                },
                ...example.source_run_id && {
                    source_run_id: example.source_run_id
                },
                ...example.use_source_run_io && {
                    use_source_run_io: example.use_source_run_io
                },
                ...example.use_source_run_attachments && {
                    use_source_run_attachments: example.use_source_run_attachments
                }
            };
            // Add main example data
            const stringifiedExample = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["serialize"])(exampleBody, `Serializing body for uploaded example with id: ${exampleId}`);
            const exampleBlob = new Blob([
                stringifiedExample
            ], {
                type: "application/json"
            });
            formData.append(exampleId, exampleBlob);
            // Add inputs if present
            if (example.inputs) {
                const stringifiedInputs = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["serialize"])(example.inputs, `Serializing inputs for uploaded example with id: ${exampleId}`);
                const inputsBlob = new Blob([
                    stringifiedInputs
                ], {
                    type: "application/json"
                });
                formData.append(`${exampleId}.inputs`, inputsBlob);
            }
            // Add outputs if present
            if (example.outputs) {
                const stringifiedOutputs = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$fast$2d$safe$2d$stringify$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["serialize"])(example.outputs, `Serializing outputs for uploaded example with id: ${exampleId}`);
                const outputsBlob = new Blob([
                    stringifiedOutputs
                ], {
                    type: "application/json"
                });
                formData.append(`${exampleId}.outputs`, outputsBlob);
            }
            // Add attachments if present
            if (example.attachments) {
                for (const [name, attachment] of Object.entries(example.attachments)){
                    let mimeType;
                    let data;
                    if (Array.isArray(attachment)) {
                        [mimeType, data] = attachment;
                    } else {
                        mimeType = attachment.mimeType;
                        data = attachment.data;
                    }
                    const attachmentBlob = new Blob([
                        data
                    ], {
                        type: `${mimeType}; length=${data.byteLength}`
                    });
                    formData.append(`${exampleId}.attachment.${name}`, attachmentBlob);
                }
            }
        }
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}${this._getPlatformEndpointPath(`datasets/${datasetId}/examples`)}`, {
                method: "POST",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body: formData
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "upload examples");
            return res;
        });
        return response.json();
    }
    async updatePrompt(promptIdentifier, options) {
        if (!await this.promptExists(promptIdentifier)) {
            throw new Error("Prompt does not exist, you must create it first.");
        }
        const [owner, promptName] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseHubIdentifier"])(promptIdentifier);
        if (!await this._currentTenantIsOwner(owner)) {
            throw await this._ownerConflictError("update a prompt", owner);
        }
        const payload = {};
        if (options?.description !== undefined) payload.description = options.description;
        if (options?.readme !== undefined) payload.readme = options.readme;
        if (options?.tags !== undefined) payload.tags = options.tags;
        if (options?.isPublic !== undefined) payload.is_public = options.isPublic;
        if (options?.isArchived !== undefined) payload.is_archived = options.isArchived;
        // Check if payload is empty
        if (Object.keys(payload).length === 0) {
            throw new Error("No valid update options provided");
        }
        const body = JSON.stringify(payload);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/repos/${owner}/${promptName}`, {
                method: "PATCH",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "update prompt");
            return res;
        });
        return response.json();
    }
    async deletePrompt(promptIdentifier) {
        if (!await this.promptExists(promptIdentifier)) {
            throw new Error("Prompt does not exist, you must create it first.");
        }
        const [owner, promptName, _] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseHubIdentifier"])(promptIdentifier);
        if (!await this._currentTenantIsOwner(owner)) {
            throw await this._ownerConflictError("delete a prompt", owner);
        }
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/repos/${owner}/${promptName}`, {
                method: "DELETE",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "delete prompt");
            return res;
        });
        return response.json();
    }
    /**
     * Generate a cache key for a prompt.
     * Format: "{identifier}" or "{identifier}:with_model"
     */ _getPromptCacheKey(promptIdentifier, includeModel) {
        const suffix = includeModel ? ":with_model" : "";
        return `${promptIdentifier}${suffix}`;
    }
    /**
     * Fetch a prompt commit directly from the API (bypassing cache).
     */ async _fetchPromptFromApi(promptIdentifier, options) {
        const [owner, promptName, commitHash] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseHubIdentifier"])(promptIdentifier);
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/commits/${owner}/${promptName}/${commitHash}${options?.includeModel ? "?include_model=true" : ""}`, {
                method: "GET",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "pull prompt commit");
            return res;
        });
        const result = await response.json();
        return {
            owner,
            repo: promptName,
            commit_hash: result.commit_hash,
            manifest: result.manifest,
            examples: result.examples,
            hub_model_config: result.model_config,
            hub_model_provider: result.model_provider
        };
    }
    /**
     * Pull a prompt commit from the LangSmith API.
     *
     * Public prompts referenced by owner/name cross a trust boundary because the
     * prompt manifest may contain serialized LangChain objects and configuration
     * that affect runtime behavior. For example, a prompt can intentionally
     * configure a model with a custom base URL, headers, model name, or other
     * constructor arguments. These are supported features, but they also mean the
     * prompt contents should be treated as executable configuration rather than
     * plain text.
     *
     * Set `dangerouslyPullPublicPrompt: true` only after reviewing and trusting
     * the prompt contents, not merely the publishing account. Prompts from your
     * own or your organization's account can still be unsafe if that account or
     * prompt was compromised.
     *
     * When pulling a trusted external prompt, prefer pinning to a specific commit
     * rather than following a mutable latest version. Using `includeModel: true`
     * increases risk and should be avoided for public prompts or prompts outside
     * your own organization.
     */ async pullPromptCommit(promptIdentifier, options) {
        assertPullPublicPromptAllowed(promptIdentifier, options?.dangerouslyPullPublicPrompt);
        // Check cache first if not skipped
        const refreshFunc = this._fetchPromptFromApi.bind(this, promptIdentifier, options);
        if (!options?.skipCache && this._promptCache) {
            const cacheKey = this._getPromptCacheKey(promptIdentifier, options?.includeModel);
            const cached = this._promptCache.get(cacheKey, refreshFunc);
            if (cached) {
                return cached;
            }
            // Cache miss - fetch from API and cache it
            const result = await refreshFunc();
            this._promptCache.set(cacheKey, result, refreshFunc);
            return result;
        }
        // No cache or skip cache - fetch directly
        return this._fetchPromptFromApi(promptIdentifier, options);
    }
    /**
     * This method should not be used directly, use `import { pull } from "langchain/hub"` instead.
     * Using this method directly returns the JSON string of the prompt rather than a LangChain object.
     *
     * Public prompts referenced by owner/name cross a trust boundary because the
     * prompt manifest may contain serialized LangChain objects and configuration
     * that affect runtime behavior. For example, a prompt can intentionally
     * configure a model with a custom base URL, headers, model name, or other
     * constructor arguments. These are supported features, but they also mean the
     * prompt contents should be treated as executable configuration rather than
     * plain text.
     *
     * Set `dangerouslyPullPublicPrompt: true` only after reviewing and trusting
     * the prompt contents, not merely the publishing account. Prompts from your
     * own or your organization's account can still be unsafe if that account or
     * prompt was compromised.
     *
     * When pulling a trusted external prompt, prefer pinning to a specific commit
     * rather than following a mutable latest version. Using `includeModel: true`
     * increases risk and should be avoided for public prompts or prompts outside
     * your own organization.
     * @private
     */ async _pullPrompt(promptIdentifier, options) {
        const promptObject = await this.pullPromptCommit(promptIdentifier, {
            includeModel: options?.includeModel,
            skipCache: options?.skipCache,
            dangerouslyPullPublicPrompt: options?.dangerouslyPullPublicPrompt
        });
        const prompt = JSON.stringify(promptObject.manifest);
        return prompt;
    }
    async pushPrompt(promptIdentifier, options) {
        // Create or update prompt metadata
        if (await this.promptExists(promptIdentifier)) {
            if (options && [
                "description",
                "readme",
                "tags",
                "isPublic"
            ].some((key)=>options[key] !== undefined)) {
                await this.updatePrompt(promptIdentifier, {
                    description: options?.description,
                    readme: options?.readme,
                    tags: options?.tags,
                    isPublic: options?.isPublic
                });
            }
        } else {
            await this.createPrompt(promptIdentifier, {
                description: options?.description,
                readme: options?.readme,
                tags: options?.tags,
                isPublic: options?.isPublic
            });
        }
        if (!options?.object) {
            return await this._getPromptUrl(promptIdentifier);
        }
        // Create a commit with the new manifest
        const url = await this.createCommit(promptIdentifier, options?.object, {
            parentCommitHash: options?.parentCommitHash,
            tags: options?.commitTags,
            description: options?.commitDescription
        });
        return url;
    }
    /**
     * Check if an agent repo exists.
     */ async agentExists(identifier) {
        const [owner, name] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseHubIdentifier"])(identifier);
        return this._repoExists(owner, name);
    }
    /**
     * Check if a skill repo exists.
     */ async skillExists(identifier) {
        const [owner, name] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseHubIdentifier"])(identifier);
        return this._repoExists(owner, name);
    }
    /**
     * Pull an agent directory from Hub.
     * @param identifier The identifier (owner/name[:version]).
     * @param options.version Commit hash or tag; overrides identifier's version.
     */ async pullAgent(identifier, options) {
        return await this._pullDirectory(identifier, "agent", options?.version);
    }
    /**
     * Pull a skill directory from Hub.
     */ async pullSkill(identifier, options) {
        return await this._pullDirectory(identifier, "skill", options?.version);
    }
    /**
     * Push an agent to Hub. Creates the repo if missing, patches metadata if
     * provided, then commits the given files.
     * @returns The URL of the resulting commit.
     */ async pushAgent(identifier, options) {
        return this._pushDirectory(identifier, "agent", options);
    }
    /**
     * Push a skill to Hub.
     */ async pushSkill(identifier, options) {
        return this._pushDirectory(identifier, "skill", options);
    }
    /**
     * Delete an agent and all its owned child file repos.
     */ async deleteAgent(identifier) {
        return this._deleteDirectory(identifier);
    }
    /**
     * Delete a skill and all its owned child file repos.
     */ async deleteSkill(identifier) {
        return this._deleteDirectory(identifier);
    }
    /**
     * List agent repos. Yields one at a time, auto-paginating.
     */ async *listAgents(options) {
        yield* this._listReposByType("agent", options);
    }
    /**
     * List skill repos. Yields one at a time, auto-paginating.
     */ async *listSkills(options) {
        yield* this._listReposByType("skill", options);
    }
    async *_listReposByType(repoType, options) {
        const params = new URLSearchParams();
        params.append("repo_type", repoType);
        params.append("is_archived", (!!options?.isArchived).toString());
        if (options?.isPublic !== undefined) {
            params.append("is_public", options.isPublic.toString());
        }
        if (options?.query) {
            params.append("query", options.query);
        }
        for await (const repos of this._getPaginated("/repos", params, (res)=>res.repos)){
            yield* repos;
        }
    }
    async _pullDirectory(identifier, repoType, version) {
        const [owner, name, parsedVersion] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseHubIdentifier"])(identifier);
        const resolvedVersion = version ?? (parsedVersion !== "latest" ? parsedVersion : undefined);
        const url = new URL(`${this.apiUrl}/v1/platform/hub/repos/${owner}/${name}/directories`);
        url.searchParams.set("repo_type", repoType);
        if (resolvedVersion) {
            url.searchParams.set("commit", resolvedVersion);
        }
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(url.toString(), {
                method: "GET",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "pull directory");
            return res;
        });
        return await response.json();
    }
    async _pushDirectory(identifier, repoType, options) {
        if (options.parentCommit !== undefined && (options.parentCommit.length < 8 || options.parentCommit.length > 64)) {
            throw new Error("parent_commit must be 8-64 characters");
        }
        const [owner, name] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseHubIdentifier"])(identifier);
        if (!await this._currentTenantIsOwner(owner)) {
            throw await this._ownerConflictError(`push ${repoType}`, owner);
        }
        if (await this._repoExists(owner, name)) {
            if (options.description !== undefined || options.readme !== undefined || options.tags !== undefined || options.isPublic !== undefined) {
                await this._updateRepoMetadata(owner, name, options);
            }
        } else {
            const REPO_HANDLE_PATTERN = /^[a-z][a-z0-9-_]*$/;
            if (!REPO_HANDLE_PATTERN.test(name)) {
                throw new Error(`Invalid repo_handle ${JSON.stringify(name)}: must match ${REPO_HANDLE_PATTERN}`);
            }
            await this._createRepo(name, repoType, options);
        }
        const body = {
            files: options.files
        };
        if (options.parentCommit) {
            body.parent_commit = options.parentCommit;
        }
        const response = await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/v1/platform/hub/repos/${owner}/${name}/directories/commits`, {
                method: "POST",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body: JSON.stringify(body)
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, `push ${repoType}`);
            return res;
        });
        const data = await response.json();
        const commitHash = data.commit.commit_hash;
        const settings = await this._getSettings();
        const query = new URLSearchParams({
            organizationId: settings.id
        });
        return `${this.getHostUrl()}/context/${name}/${commitHash.slice(0, 8)}?${query.toString()}`;
    }
    async _deleteDirectory(identifier) {
        const [owner, name] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompts$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["parseHubIdentifier"])(identifier);
        if (!await this._currentTenantIsOwner(owner)) {
            throw await this._ownerConflictError("delete", owner);
        }
        await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/v1/platform/hub/repos/${owner}/${name}/directories`, {
                method: "DELETE",
                headers: this._mergedHeaders,
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "delete directory");
            return res;
        });
    }
    async _repoExists(owner, name) {
        try {
            await this.caller.call(async ()=>{
                const res = await this._fetch(`${this.apiUrl}/repos/${owner}/${name}`, {
                    method: "GET",
                    headers: this._mergedHeaders,
                    signal: AbortSignal.timeout(this.timeout_ms),
                    ...this.fetchOptions
                });
                await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "check repo exists");
                return res;
            });
            return true;
        } catch (e) {
            if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["isLangSmithNotFoundError"])(e)) {
                return false;
            }
            throw e;
        }
    }
    async _createRepo(name, repoType, options) {
        const body = {
            repo_handle: name,
            repo_type: repoType,
            is_public: !!options.isPublic
        };
        if (options.description !== undefined) body.description = options.description;
        if (options.readme !== undefined) body.readme = options.readme;
        if (options.tags !== undefined) body.tags = options.tags;
        try {
            await this.caller.call(async ()=>{
                const res = await this._fetch(`${this.apiUrl}/repos/`, {
                    method: "POST",
                    headers: {
                        ...this._mergedHeaders,
                        "Content-Type": "application/json"
                    },
                    signal: AbortSignal.timeout(this.timeout_ms),
                    ...this.fetchOptions,
                    body: JSON.stringify(body)
                });
                await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, `create ${repoType}`);
                return res;
            });
        } catch (e) {
            if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["isLangSmithConflictError"])(e)) {
                return;
            }
            throw e;
        }
    }
    async _updateRepoMetadata(owner, name, options) {
        const body = {};
        if (options.description !== undefined) body.description = options.description;
        if (options.readme !== undefined) body.readme = options.readme;
        if (options.tags !== undefined) body.tags = options.tags;
        if (options.isPublic !== undefined) body.is_public = options.isPublic;
        if (Object.keys(body).length === 0) return;
        await this.caller.call(async ()=>{
            const res = await this._fetch(`${this.apiUrl}/repos/${owner}/${name}`, {
                method: "PATCH",
                headers: {
                    ...this._mergedHeaders,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(this.timeout_ms),
                ...this.fetchOptions,
                body: JSON.stringify(body)
            });
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["raiseForStatus"])(res, "update repo metadata");
            return res;
        });
    }
    /**
     * Clone a public dataset to your own langsmith tenant.
     * This operation is idempotent. If you already have a dataset with the given name,
     * this function will do nothing.
  
     * @param {string} tokenOrUrl The token of the public dataset to clone.
     * @param {Object} [options] Additional options for cloning the dataset.
     * @param {string} [options.sourceApiUrl] The URL of the langsmith server where the data is hosted. Defaults to the API URL of your current client.
     * @param {string} [options.datasetName] The name of the dataset to create in your tenant. Defaults to the name of the public dataset.
     * @returns {Promise<void>}
     */ async clonePublicDataset(tokenOrUrl, options = {}) {
        const { sourceApiUrl = this.apiUrl, datasetName } = options;
        const [parsedApiUrl, tokenUuid] = this.parseTokenOrUrl(tokenOrUrl, sourceApiUrl);
        const sourceClient = new Client({
            apiUrl: parsedApiUrl,
            // Placeholder API key not needed anymore in most cases, but
            // some private deployments may have API key-based rate limiting
            // that would cause this to fail if we provide no value.
            apiKey: "placeholder"
        });
        const ds = await sourceClient.readSharedDataset(tokenUuid);
        const finalDatasetName = datasetName || ds.name;
        try {
            if (await this.hasDataset({
                datasetId: finalDatasetName
            })) {
                console.log(`Dataset ${finalDatasetName} already exists in your tenant. Skipping.`);
                return;
            }
        } catch (_) {
        // `.hasDataset` will throw an error if the dataset does not exist.
        // no-op in that case
        }
        // Fetch examples first, then create the dataset
        const examples = await sourceClient.listSharedExamples(tokenUuid);
        const dataset = await this.createDataset(finalDatasetName, {
            description: ds.description,
            dataType: ds.data_type || "kv",
            inputsSchema: ds.inputs_schema_definition ?? undefined,
            outputsSchema: ds.outputs_schema_definition ?? undefined
        });
        try {
            await this.createExamples({
                inputs: examples.map((e)=>e.inputs),
                outputs: examples.flatMap((e)=>e.outputs ? [
                        e.outputs
                    ] : []),
                datasetId: dataset.id
            });
        } catch (e) {
            console.error(`An error occurred while creating dataset ${finalDatasetName}. ` + "You should delete it manually.");
            throw e;
        }
    }
    parseTokenOrUrl(urlOrToken, apiUrl, numParts = 2, kind = "dataset") {
        // Try parsing as UUID
        try {
            (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["assertUuid"])(urlOrToken); // Will throw if it's not a UUID.
            return [
                apiUrl,
                urlOrToken
            ];
        } catch (_) {
        // no-op if it's not a uuid
        }
        // Parse as URL
        try {
            const parsedUrl = new URL(urlOrToken);
            const pathParts = parsedUrl.pathname.split("/").filter((part)=>part !== "");
            if (pathParts.length >= numParts) {
                const tokenUuid = pathParts[pathParts.length - numParts];
                return [
                    apiUrl,
                    tokenUuid
                ];
            } else {
                throw new Error(`Invalid public ${kind} URL: ${urlOrToken}`);
            }
        } catch (_error) {
            throw new Error(`Invalid public ${kind} URL or token: ${urlOrToken}`);
        }
    }
    /**
     * Cleanup resources held by the client.
     * Stops the cache's background refresh timer.
     */ cleanup() {
        if (this._promptCache) {
            this._promptCache.stop();
        }
    }
    /**
     * Awaits all pending trace batches. Useful for environments where
     * you need to be sure that all tracing requests finish before execution ends,
     * such as serverless environments.
     *
     * @example
     * ```
     * import { Client } from "langsmith";
     *
     * const client = new Client();
     *
     * try {
     *   // Tracing happens here
     *   ...
     * } finally {
     *   await client.awaitPendingTraceBatches();
     * }
     * ```
     *
     * @returns A promise that resolves once all currently pending traces have sent.
     */ async awaitPendingTraceBatches() {
        if (this.manualFlushMode) {
            console.warn("[WARNING]: When tracing in manual flush mode, you must call `await client.flush()` manually to submit trace batches.");
            return Promise.resolve();
        }
        /**
         * traceables use a backgrounded promise before updating runs to avoid blocking
         * and to allow waiting for child runs to end. Waiting a small amount of time
         * here ensures that they are able to enqueue their run operation before we await
         * queued run operations below:
         *
         * ```ts
         * const run = await traceable(async () => {
         *   return "Hello, world!";
         * }, { client })();
         *
         * await client.awaitPendingTraceBatches();
         * ```
         */ await new Promise((resolve)=>setTimeout(resolve, 1));
        // Wait for any in-flight drains (whose serialize work may still be
        // in-progress on a worker thread and not yet registered with the
        // batchIngestCaller queue) before checking queue idleness.
        while(this._pendingDrains.size > 0){
            await Promise.all([
                ...this._pendingDrains
            ]);
        }
        await Promise.all([
            ...this.autoBatchQueue.items.map(({ itemPromise })=>itemPromise),
            this.batchIngestCaller.queue.onIdle()
        ]);
        if (this.langSmithToOTELTranslator !== undefined) {
            await (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$otel$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getDefaultOTLPTracerComponents"])()?.DEFAULT_LANGSMITH_SPAN_PROCESSOR?.forceFlush();
        }
    }
    /**
     * Returns a string representation of the Client instance.
     * This method is called when the object is converted to a string
     * or logged, ensuring sensitive information like API keys is not exposed.
     *
     * @returns A string representation of the Client.
     */ toString() {
        const params = [
            `apiUrl=${JSON.stringify(this.apiUrl)}`
        ];
        if (this.webUrl !== undefined) {
            params.push(`webUrl=${JSON.stringify(this.webUrl)}`);
        }
        if (this.workspaceId !== undefined) {
            params.push(`workspaceId=${JSON.stringify(this.workspaceId)}`);
        }
        return `[LangSmithClient ${params.join(" ")}]`;
    }
    /**
     * Custom inspect method for Node.js.
     * This method is called when the object is inspected in the Node.js REPL
     * or with console.log, ensuring sensitive information like API keys is not exposed.
     *
     * @returns A string representation of the Client for inspection.
     */ [Symbol.for("nodejs.util.inspect.custom")]() {
        return this.toString();
    }
}
Object.defineProperty(Client, "_fallbackDirsCreated", {
    enumerable: true,
    configurable: true,
    writable: true,
    value: new Set()
});
function isExampleCreate(input) {
    return "dataset_id" in input || "dataset_name" in input;
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/env.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "isTracingEnabled",
    ()=>isTracingEnabled
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/env.js [app-route] (ecmascript)");
;
const isTracingEnabled = (tracingEnabled)=>{
    if (tracingEnabled !== undefined) {
        return tracingEnabled;
    }
    const envVars = [
        "TRACING_V2",
        "TRACING"
    ];
    return !!envVars.find((envVar)=>(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])(envVar) === "true");
};
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/singletons/constants.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "_LC_CHILD_RUN_END_PROMISES_KEY",
    ()=>_LC_CHILD_RUN_END_PROMISES_KEY,
    "_LC_CONTEXT_VARIABLES_KEY",
    ()=>_LC_CONTEXT_VARIABLES_KEY,
    "_REPLICA_TRACE_ROOTS_KEY",
    ()=>_REPLICA_TRACE_ROOTS_KEY
]);
const _LC_CONTEXT_VARIABLES_KEY = Symbol.for("lc:context_variables");
const _LC_CHILD_RUN_END_PROMISES_KEY = Symbol.for("lc:child_run_end_promises");
const _REPLICA_TRACE_ROOTS_KEY = Symbol.for("langsmith:replica_trace_roots");
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/context_vars.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "getContextVar",
    ()=>getContextVar,
    "setContextVar",
    ()=>setContextVar
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/singletons/constants.js [app-route] (ecmascript)");
;
function getContextVar(runTree, key) {
    if (__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["_LC_CONTEXT_VARIABLES_KEY"] in runTree) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const contextVars = runTree[__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["_LC_CONTEXT_VARIABLES_KEY"]];
        return contextVars[key];
    }
    return undefined;
}
function setContextVar(// eslint-disable-next-line @typescript-eslint/no-explicit-any
runTree, key, value) {
    const contextVars = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["_LC_CONTEXT_VARIABLES_KEY"] in runTree ? runTree[__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["_LC_CONTEXT_VARIABLES_KEY"]] : {};
    contextVars[key] = value;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    runTree[__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["_LC_CONTEXT_VARIABLES_KEY"]] = contextVars;
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v5.js [app-route] (ecmascript) <locals> <export default as v5>", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "v5",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v5$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["default"]
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v5$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v5.js [app-route] (ecmascript) <locals>");
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/run_trees.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "RunTree",
    ()=>RunTree,
    "convertToDottedOrderFormat",
    ()=>convertToDottedOrderFormat,
    "isRunTree",
    ()=>isRunTree,
    "isRunnableConfigLike",
    ()=>isRunnableConfigLike
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$client$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/client.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/env.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/error.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/singletons/constants.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$context_vars$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/context_vars.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/env.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$project$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/project.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$warn$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/warn.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/_uuid.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v5$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__$3c$export__default__as__v5$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/uuid/src/v5.js [app-route] (ecmascript) <locals> <export default as v5>");
;
;
;
;
;
;
;
;
;
;
;
const TIMESTAMP_LENGTH = 36;
// DNS namespace for UUID v5 (same as Python's uuid.NAMESPACE_DNS)
const UUID_NAMESPACE_DNS = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";
function getReplicaKey(replica) {
    // Generate a unique key by hashing the replica's identifying properties
    // This ensures each unique replica (combination of projectName, apiUrl, workspaceId, apiKey) gets a unique key
    // Sort keys to ensure consistent hashing
    const sortedKeys = Object.keys(replica).sort();
    const keyData = sortedKeys.map((key)=>`${key}:${replica[key] ?? ""}`).join("|");
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$uuid$2f$src$2f$v5$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__$3c$export__default__as__v5$3e$__["v5"])(keyData, UUID_NAMESPACE_DNS);
}
function stripNonAlphanumeric(input) {
    return input.replace(/[-:.]/g, "");
}
function getMicrosecondPrecisionDatestring(epoch, executionOrder = 1) {
    // Date only has millisecond precision, so we use the microseconds to break
    // possible ties, avoiding incorrect run order
    const paddedOrder = executionOrder.toFixed(0).slice(0, 3).padStart(3, "0");
    return `${new Date(epoch).toISOString().slice(0, -1)}${paddedOrder}Z`;
}
function convertToDottedOrderFormat(epoch, runId, executionOrder = 1) {
    const microsecondPrecisionDatestring = getMicrosecondPrecisionDatestring(epoch, executionOrder);
    return {
        dottedOrder: stripNonAlphanumeric(microsecondPrecisionDatestring) + runId,
        microsecondPrecisionDatestring
    };
}
const HEADER_SAFE_REPLICA_FIELDS = new Set([
    "projectName",
    "updates",
    "reroot"
]);
function filterReplicaForHeaders(replica) {
    const filtered = {};
    for (const key of Object.keys(replica)){
        if (HEADER_SAFE_REPLICA_FIELDS.has(key)) {
            filtered[key] = replica[key];
        }
    }
    return filtered;
}
/**
 * Baggage header information
 */ class Baggage {
    constructor(metadata, tags, project_name, replicas){
        Object.defineProperty(this, "metadata", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "tags", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "project_name", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "replicas", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        this.metadata = metadata;
        this.tags = tags;
        this.project_name = project_name;
        this.replicas = replicas;
    }
    static fromHeader(value) {
        const items = value.split(",");
        let metadata = {};
        let tags = [];
        let project_name;
        let replicas;
        for (const item of items){
            const [key, uriValue] = item.split("=");
            const value = decodeURIComponent(uriValue);
            if (key === "langsmith-metadata") {
                metadata = JSON.parse(value);
            } else if (key === "langsmith-tags") {
                tags = value.split(",");
            } else if (key === "langsmith-project") {
                project_name = value;
            } else if (key === "langsmith-replicas") {
                const parsed = JSON.parse(value);
                replicas = parsed.map((replica)=>{
                    if (Array.isArray(replica)) {
                        return replica;
                    }
                    return filterReplicaForHeaders(replica);
                });
            }
        }
        return new Baggage(metadata, tags, project_name, replicas);
    }
    toHeader() {
        const items = [];
        if (this.metadata && Object.keys(this.metadata).length > 0) {
            items.push(`langsmith-metadata=${encodeURIComponent(JSON.stringify(this.metadata))}`);
        }
        if (this.tags && this.tags.length > 0) {
            items.push(`langsmith-tags=${encodeURIComponent(this.tags.join(","))}`);
        }
        if (this.project_name) {
            items.push(`langsmith-project=${encodeURIComponent(this.project_name)}`);
        }
        return items.join(",");
    }
}
class RunTree {
    constructor(originalConfig){
        Object.defineProperty(this, "id", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "name", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "run_type", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "project_name", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "parent_run", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "parent_run_id", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "child_runs", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "start_time", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "end_time", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "extra", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "tags", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "error", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "serialized", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "inputs", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "outputs", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "reference_example_id", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "client", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "events", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "trace_id", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "dotted_order", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "tracingEnabled", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "execution_order", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "child_execution_order", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        /**
         * Attachments associated with the run.
         * Each entry is a tuple of [mime_type, bytes]
         */ Object.defineProperty(this, "attachments", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        /**
         * Projects to replicate this run to with optional updates.
         */ Object.defineProperty(this, "replicas", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        Object.defineProperty(this, "distributedParentId", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        /**
         * @interface
         */ Object.defineProperty(this, "_serialized_start_time", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        /**
         * @internal
         */ Object.defineProperty(this, "_awaitInputsOnPost", {
            enumerable: true,
            configurable: true,
            writable: true,
            value: void 0
        });
        // If you pass in a run tree directly, return a shallow clone
        if (isRunTree(originalConfig)) {
            Object.assign(this, {
                ...originalConfig
            });
            return;
        }
        const defaultConfig = RunTree.getDefaultConfig();
        const { metadata, ...config } = originalConfig;
        const client = config.client ?? RunTree.getSharedClient();
        const dedupedMetadata = {
            ...metadata,
            ...config?.extra?.metadata
        };
        config.extra = {
            ...config.extra,
            metadata: dedupedMetadata
        };
        if ("id" in config && config.id == null) {
            delete config.id;
        }
        Object.assign(this, {
            ...defaultConfig,
            ...config,
            client
        });
        this.execution_order ??= 1;
        this.child_execution_order ??= 1;
        // Generate serialized start time for ID generation
        if (!this.dotted_order) {
            this._serialized_start_time = getMicrosecondPrecisionDatestring(this.start_time, this.execution_order);
        }
        // Generate id from serialized start_time if not provided
        if (!this.id) {
            this.id = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["uuid7FromTime"])(this._serialized_start_time ?? this.start_time);
        }
        if (!this.trace_id) {
            if (this.parent_run) {
                this.trace_id = this.parent_run.trace_id ?? this.id;
            } else {
                this.trace_id = this.id;
            }
        }
        this.replicas = _ensureWriteReplicas(this.replicas);
        // Now set the dotted order with the actual ID
        if (!this.dotted_order) {
            const { dottedOrder } = convertToDottedOrderFormat(this.start_time, this.id, this.execution_order);
            if (this.parent_run) {
                this.dotted_order = this.parent_run.dotted_order + "." + dottedOrder;
            } else {
                this.dotted_order = dottedOrder;
            }
        }
    }
    set metadata(metadata) {
        this.extra = {
            ...this.extra,
            metadata: {
                ...this.extra?.metadata,
                ...metadata
            }
        };
    }
    get metadata() {
        return this.extra?.metadata;
    }
    static getDefaultConfig() {
        const start_time = Date.now();
        return {
            run_type: "chain",
            project_name: (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$project$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getDefaultProjectName"])(),
            child_runs: [],
            api_url: (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getEnvironmentVariable"])("LANGCHAIN_ENDPOINT") ?? "http://localhost:1984",
            api_key: (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getEnvironmentVariable"])("LANGCHAIN_API_KEY"),
            caller_options: {},
            start_time,
            serialized: {},
            inputs: {},
            extra: {}
        };
    }
    static getSharedClient() {
        if (!RunTree.sharedClient) {
            RunTree.sharedClient = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$client$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["Client"]();
        }
        return RunTree.sharedClient;
    }
    createChild(config) {
        const child_execution_order = this.child_execution_order + 1;
        // Handle replicas: if child has its own replicas, use those; otherwise inherit parent's (with reroot stripped)
        // Reroot should only apply to the run where it's explicitly configured, not propagate down
        const inheritedReplicas = this.replicas?.map((replica)=>{
            const { reroot, ...rest } = replica;
            return rest;
        });
        const childReplicas = config.replicas ?? inheritedReplicas;
        const child = new RunTree({
            ...config,
            parent_run: this,
            project_name: this.project_name,
            replicas: childReplicas,
            client: this.client,
            tracingEnabled: this.tracingEnabled,
            execution_order: child_execution_order,
            child_execution_order: child_execution_order
        });
        // Propagate all parent metadata; child metadata takes precedence.
        const parentMeta = this.extra?.metadata ?? {};
        const childMeta = child.extra?.metadata ?? {};
        if (Object.keys(parentMeta).length > 0) {
            child.extra = {
                ...child.extra,
                metadata: {
                    ...parentMeta,
                    ...childMeta
                }
            };
        }
        // Copy context vars over into the new run tree.
        if (__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["_LC_CONTEXT_VARIABLES_KEY"] in this) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            child[__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["_LC_CONTEXT_VARIABLES_KEY"]] = this[__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["_LC_CONTEXT_VARIABLES_KEY"]];
        }
        const LC_CHILD = Symbol.for("lc:child_config");
        const presentConfig = config.extra?.[LC_CHILD] ?? this.extra[LC_CHILD];
        // tracing for LangChain is defined by the _parentRunId and runMap of the tracer
        if (isRunnableConfigLike(presentConfig)) {
            const newConfig = {
                ...presentConfig
            };
            const callbacks = isCallbackManagerLike(newConfig.callbacks) ? newConfig.callbacks.copy?.() : undefined;
            if (callbacks) {
                // update the parent run id
                Object.assign(callbacks, {
                    _parentRunId: child.id
                });
                // only populate if we're in a newer LC.JS version
                callbacks.handlers?.find(isLangChainTracerLike)?.updateFromRunTree?.(child);
                newConfig.callbacks = callbacks;
            }
            child.extra[LC_CHILD] = newConfig;
        }
        // propagate child_execution_order upwards
        const visited = new Set();
        let current = this;
        while(current != null && !visited.has(current.id)){
            visited.add(current.id);
            current.child_execution_order = Math.max(current.child_execution_order, child_execution_order);
            current = current.parent_run;
        }
        this.child_runs.push(child);
        return child;
    }
    async end(outputs, error, endTime = Date.now(), metadata) {
        this.outputs = this.outputs ?? outputs;
        this.error = this.error ?? error;
        this.end_time = this.end_time ?? endTime;
        if (metadata && Object.keys(metadata).length > 0) {
            this.extra = this.extra ? {
                ...this.extra,
                metadata: {
                    ...this.extra.metadata,
                    ...metadata
                }
            } : {
                metadata
            };
        }
    }
    _convertToCreate(run, runtimeEnv, excludeChildRuns = true) {
        const runExtra = run.extra ?? {};
        // Avoid overwriting the runtime environment if it's already set
        if (runExtra?.runtime?.library === undefined) {
            if (!runExtra.runtime) {
                runExtra.runtime = {};
            }
            if (runtimeEnv) {
                for (const [k, v] of Object.entries(runtimeEnv)){
                    if (!runExtra.runtime[k]) {
                        runExtra.runtime[k] = v;
                    }
                }
            }
        }
        const parent_run_id = run.parent_run?.id ?? run.parent_run_id;
        let child_runs;
        if (!excludeChildRuns) {
            child_runs = run.child_runs.map((child_run)=>this._convertToCreate(child_run, runtimeEnv, excludeChildRuns));
        } else {
            child_runs = [];
        }
        return {
            id: run.id,
            name: run.name,
            start_time: run._serialized_start_time ?? run.start_time,
            end_time: run.end_time,
            run_type: run.run_type,
            reference_example_id: run.reference_example_id,
            extra: runExtra,
            serialized: run.serialized,
            error: run.error,
            inputs: run.inputs,
            outputs: run.outputs,
            session_name: run.project_name,
            child_runs: child_runs,
            parent_run_id: parent_run_id,
            trace_id: run.trace_id,
            dotted_order: run.dotted_order,
            tags: run.tags,
            attachments: run.attachments,
            events: run.events
        };
    }
    _sliceParentId(parentId, run) {
        /**
         * Slice the parent id from dotted order.
         * Additionally check if the current run is a child of the parent. If so, update
         * the parent_run_id to undefined, and set the trace id to the new root id after
         * parent_id.
         */ if (run.dotted_order) {
            const segs = run.dotted_order.split(".");
            let startIdx = null;
            // Find the index of the parent ID in the dotted order
            for(let idx = 0; idx < segs.length; idx++){
                const segId = segs[idx].slice(-TIMESTAMP_LENGTH);
                if (segId === parentId) {
                    startIdx = idx;
                    break;
                }
            }
            if (startIdx !== null) {
                // Trim segments to start after parent_id (exclusive)
                const trimmedSegs = segs.slice(startIdx + 1);
                // Rebuild dotted_order
                run.dotted_order = trimmedSegs.join(".");
                if (trimmedSegs.length > 0) {
                    run.trace_id = trimmedSegs[0].slice(-TIMESTAMP_LENGTH);
                } else {
                    run.trace_id = run.id;
                }
            }
        }
        if (run.parent_run_id === parentId) {
            // We've found the new root node.
            run.parent_run_id = undefined;
        }
    }
    _setReplicaTraceRoot(replicaKey, traceRootId) {
        // Set the replica trace root in context vars on this run and all descendants
        const replicaTraceRoots = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$context_vars$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getContextVar"])(this, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["_REPLICA_TRACE_ROOTS_KEY"]) ?? {};
        replicaTraceRoots[replicaKey] = traceRootId;
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$context_vars$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["setContextVar"])(this, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["_REPLICA_TRACE_ROOTS_KEY"], replicaTraceRoots);
        // Recursively update all descendants to avoid race conditions
        // around run tree creation vs processing time
        for (const child of this.child_runs){
            child._setReplicaTraceRoot(replicaKey, traceRootId);
        }
    }
    _remapForProject(params) {
        const { projectName, runtimeEnv, excludeChildRuns = true, reroot = false, distributedParentId, apiUrl, apiKey, workspaceId } = params;
        const baseRun = this._convertToCreate(this, runtimeEnv, excludeChildRuns);
        // Skip remapping if project name is the same
        if (projectName === this.project_name) {
            return {
                ...baseRun,
                session_name: projectName
            };
        }
        // Apply reroot logic before ID remapping
        if (reroot) {
            if (distributedParentId) {
                // If we have a distributed parent ID, slice at that point
                this._sliceParentId(distributedParentId, baseRun);
            } else {
                // If no distributed parent ID, simply make this run a root run
                // by removing parent_run_id and resetting trace info
                baseRun.parent_run_id = undefined;
                // Keep the current run as the trace root
                if (baseRun.dotted_order) {
                    // Reset dotted order to just this run
                    const segs = baseRun.dotted_order.split(".");
                    if (segs.length > 0) {
                        baseRun.dotted_order = segs[segs.length - 1];
                        baseRun.trace_id = baseRun.id;
                    }
                }
            }
            // Store this run's original ID in context vars so descendants know the new trace root
            // We store the original ID (before remapping) so it can be found in dotted_order
            const replicaKey = getReplicaKey({
                projectName,
                apiUrl,
                apiKey,
                workspaceId
            });
            this._setReplicaTraceRoot(replicaKey, baseRun.id);
        }
        // If an ancestor was rerooted for this replica, update trace_id and dotted_order
        // to reflect the new trace hierarchy. This is tracked via context variables.
        let ancestorRerootedTraceId;
        if (!reroot) {
            const replicaTraceRoots = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$context_vars$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getContextVar"])(this, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$constants$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["_REPLICA_TRACE_ROOTS_KEY"]) ?? {};
            const replicaKey = getReplicaKey({
                projectName,
                apiUrl,
                apiKey,
                workspaceId
            });
            ancestorRerootedTraceId = replicaTraceRoots[replicaKey];
            if (ancestorRerootedTraceId) {
                // An ancestor was rerooted for this replica, so set our trace_id
                // to the ancestor's original (unmapped) ID. It will be remapped along with other IDs.
                baseRun.trace_id = ancestorRerootedTraceId;
                // Also slice the dotted_order to start from the new trace root
                // This ensures descendants of a rerooted ancestor have correct hierarchy
                if (baseRun.dotted_order) {
                    const segs = baseRun.dotted_order.split(".");
                    let rootIdx = null;
                    // Find the new trace root's segment in dotted_order
                    for(let idx = 0; idx < segs.length; idx++){
                        const segId = segs[idx].slice(-TIMESTAMP_LENGTH);
                        if (segId === ancestorRerootedTraceId) {
                            rootIdx = idx;
                            break;
                        }
                    }
                    if (rootIdx !== null) {
                        // Keep segments from new trace root onwards
                        const trimmedSegs = segs.slice(rootIdx);
                        baseRun.dotted_order = trimmedSegs.join(".");
                    }
                }
            }
        }
        // Remap IDs for the replica using nonCryptographicUuid7Deterministic
        // This ensures consistency across runs in the same replica while
        // preserving UUID7 properties (time-ordering, monotonicity)
        const oldId = baseRun.id;
        const newId = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["nonCryptographicUuid7Deterministic"])(oldId, projectName);
        // Remap trace_id
        let newTraceId;
        if (baseRun.trace_id) {
            newTraceId = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["nonCryptographicUuid7Deterministic"])(baseRun.trace_id, projectName);
        } else {
            newTraceId = newId;
        }
        // Remap parent_run_id
        let newParentId;
        if (baseRun.parent_run_id) {
            newParentId = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["nonCryptographicUuid7Deterministic"])(baseRun.parent_run_id, projectName);
        }
        // Remap dotted_order segments
        let newDottedOrder;
        if (baseRun.dotted_order) {
            const segs = baseRun.dotted_order.split(".");
            const remappedSegs = segs.map((seg)=>{
                // Extract the UUID from the segment (last TIMESTAMP_LENGTH characters)
                const segId = seg.slice(-TIMESTAMP_LENGTH);
                const remappedId = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["nonCryptographicUuid7Deterministic"])(segId, projectName);
                // Replace the UUID part while keeping the timestamp prefix
                return seg.slice(0, -TIMESTAMP_LENGTH) + remappedId;
            });
            newDottedOrder = remappedSegs.join(".");
        }
        return {
            ...baseRun,
            id: newId,
            trace_id: newTraceId,
            parent_run_id: newParentId,
            dotted_order: newDottedOrder,
            session_name: projectName
        };
    }
    async postRun(excludeChildRuns = true) {
        // Applies when `processInputs` is an async function
        if (this._awaitInputsOnPost) {
            this.inputs = await this.inputs;
        }
        try {
            const runtimeEnv = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getRuntimeEnvironment"])();
            if (this.replicas && this.replicas.length > 0) {
                for (const { projectName, apiKey, apiUrl, workspaceId, reroot, client: replicaClient } of this.replicas){
                    const runCreate = this._remapForProject({
                        projectName: projectName ?? this.project_name,
                        runtimeEnv,
                        excludeChildRuns: true,
                        reroot,
                        distributedParentId: this.distributedParentId,
                        apiUrl,
                        apiKey,
                        workspaceId
                    });
                    const targetClient = replicaClient ?? this.client;
                    await targetClient.createRun(runCreate, {
                        apiKey,
                        apiUrl,
                        workspaceId
                    });
                }
            } else {
                const runCreate = this._convertToCreate(this, runtimeEnv, excludeChildRuns);
                await this.client.createRun(runCreate);
            }
            if (!excludeChildRuns) {
                (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$warn$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["warnOnce"])("Posting with excludeChildRuns=false is deprecated and will be removed in a future version.");
                for (const childRun of this.child_runs){
                    await childRun.postRun(false);
                }
            }
            this.child_runs = [];
        } catch (error) {
            console.error(`Error in postRun for run ${this.id}:`, error);
        }
    }
    async patchRun(options) {
        if (this.replicas && this.replicas.length > 0) {
            for (const { projectName, apiKey, apiUrl, workspaceId, updates, reroot, client: replicaClient } of this.replicas){
                const runData = this._remapForProject({
                    projectName: projectName ?? this.project_name,
                    runtimeEnv: undefined,
                    excludeChildRuns: true,
                    reroot,
                    distributedParentId: this.distributedParentId,
                    apiUrl,
                    apiKey,
                    workspaceId
                });
                const updatePayload = {
                    id: runData.id,
                    name: runData.name,
                    run_type: runData.run_type,
                    start_time: runData.start_time,
                    outputs: runData.outputs,
                    error: runData.error,
                    parent_run_id: runData.parent_run_id,
                    session_name: runData.session_name,
                    reference_example_id: runData.reference_example_id,
                    end_time: runData.end_time,
                    dotted_order: runData.dotted_order,
                    trace_id: runData.trace_id,
                    events: runData.events,
                    tags: runData.tags,
                    extra: runData.extra,
                    attachments: this.attachments,
                    ...updates
                };
                // Important that inputs is not a key in the run update
                // if excluded because it will overwrite the run create if the
                // two operations are merged during batching
                if (!options?.excludeInputs) {
                    updatePayload.inputs = runData.inputs;
                }
                const targetClient = replicaClient ?? this.client;
                await targetClient.updateRun(runData.id, updatePayload, {
                    apiKey,
                    apiUrl,
                    workspaceId
                });
            }
        } else {
            try {
                const runUpdate = {
                    name: this.name,
                    run_type: this.run_type,
                    start_time: this._serialized_start_time ?? this.start_time,
                    end_time: this.end_time,
                    error: this.error,
                    outputs: this.outputs,
                    parent_run_id: this.parent_run?.id ?? this.parent_run_id,
                    reference_example_id: this.reference_example_id,
                    extra: this.extra,
                    events: this.events,
                    dotted_order: this.dotted_order,
                    trace_id: this.trace_id,
                    tags: this.tags,
                    attachments: this.attachments,
                    session_name: this.project_name
                };
                // Important that inputs is not a key in the run update
                // if excluded because it will overwrite the run create if the
                // two operations are merged during batching
                if (!options?.excludeInputs) {
                    runUpdate.inputs = this.inputs;
                }
                await this.client.updateRun(this.id, runUpdate);
            } catch (error) {
                console.error(`Error in patchRun for run ${this.id}`, error);
            }
        }
        this.child_runs = [];
    }
    toJSON() {
        return this._convertToCreate(this, undefined, false);
    }
    /**
     * Add an event to the run tree.
     * @param event - A single event or string to add
     */ addEvent(event) {
        if (!this.events) {
            this.events = [];
        }
        if (typeof event === "string") {
            this.events.push({
                name: "event",
                time: new Date().toISOString(),
                message: event
            });
        } else {
            this.events.push({
                ...event,
                time: event.time ?? new Date().toISOString()
            });
        }
    }
    static fromRunnableConfig(parentConfig, props) {
        // We only handle the callback manager case for now
        const callbackManager = parentConfig?.callbacks;
        let parentRun;
        let projectName;
        let client;
        let tracingEnabled = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["isTracingEnabled"])();
        if (callbackManager) {
            const parentRunId = callbackManager?.getParentRunId?.() ?? "";
            const langChainTracer = callbackManager?.handlers?.find((handler)=>handler?.name == "langchain_tracer");
            parentRun = langChainTracer?.getRun?.(parentRunId);
            projectName = langChainTracer?.projectName;
            client = langChainTracer?.client;
            tracingEnabled = tracingEnabled || !!langChainTracer;
        }
        if (!parentRun) {
            return new RunTree({
                ...props,
                client,
                tracingEnabled,
                project_name: projectName
            });
        }
        const parentRunTree = new RunTree({
            name: parentRun.name,
            id: parentRun.id,
            trace_id: parentRun.trace_id,
            dotted_order: parentRun.dotted_order,
            client,
            tracingEnabled,
            project_name: projectName,
            tags: [
                ...new Set((parentRun?.tags ?? []).concat(parentConfig?.tags ?? []))
            ],
            extra: {
                metadata: {
                    ...parentRun?.extra?.metadata,
                    ...parentConfig?.metadata
                }
            }
        });
        return parentRunTree.createChild(props);
    }
    static fromDottedOrder(dottedOrder) {
        return this.fromHeaders({
            "langsmith-trace": dottedOrder
        });
    }
    static fromHeaders(headers, inheritArgs) {
        const rawHeaders = "get" in headers && typeof headers.get === "function" ? {
            "langsmith-trace": headers.get("langsmith-trace"),
            baggage: headers.get("baggage")
        } : headers;
        const headerTrace = rawHeaders["langsmith-trace"];
        if (!headerTrace || typeof headerTrace !== "string") return undefined;
        const parentDottedOrder = headerTrace.trim();
        const parsedDottedOrder = parentDottedOrder.split(".").map((part)=>{
            const [strTime, uuid] = part.split("Z");
            return {
                strTime,
                time: Date.parse(strTime + "Z"),
                uuid
            };
        });
        const traceId = parsedDottedOrder[0].uuid;
        const config = {
            ...inheritArgs,
            name: inheritArgs?.["name"] ?? "parent",
            run_type: inheritArgs?.["run_type"] ?? "chain",
            start_time: inheritArgs?.["start_time"] ?? Date.now(),
            id: parsedDottedOrder.at(-1)?.uuid,
            trace_id: traceId,
            dotted_order: parentDottedOrder
        };
        if (rawHeaders["baggage"] && typeof rawHeaders["baggage"] === "string") {
            const baggage = Baggage.fromHeader(rawHeaders["baggage"]);
            config.metadata = baggage.metadata;
            config.tags = baggage.tags;
            config.project_name = baggage.project_name;
            config.replicas = baggage.replicas;
        }
        const runTree = new RunTree(config);
        // Set the distributed parent ID to this run's ID for rerooting
        runTree.distributedParentId = runTree.id;
        return runTree;
    }
    toHeaders(headers) {
        const result = {
            "langsmith-trace": this.dotted_order,
            baggage: new Baggage(this.extra?.metadata, this.tags, this.project_name, this.replicas).toHeader()
        };
        if (headers) {
            for (const [key, value] of Object.entries(result)){
                headers.set(key, value);
            }
        }
        return result;
    }
}
Object.defineProperty(RunTree, "sharedClient", {
    enumerable: true,
    configurable: true,
    writable: true,
    value: null
});
function isRunTree(x) {
    return x != null && typeof x.createChild === "function" && typeof x.postRun === "function";
}
function isLangChainTracerLike(x) {
    return typeof x === "object" && x != null && typeof x.name === "string" && x.name === "langchain_tracer";
}
function containsLangChainTracerLike(x) {
    return Array.isArray(x) && x.some((callback)=>isLangChainTracerLike(callback));
}
function isCallbackManagerLike(x) {
    return typeof x === "object" && x != null && Array.isArray(x.handlers);
}
function isRunnableConfigLike(x) {
    // Check that it's an object with a callbacks arg
    // that has either a CallbackManagerLike object with a langchain tracer within it
    // or an array with a LangChainTracerLike object within it
    const callbacks = x?.callbacks;
    return x != null && typeof callbacks === "object" && // Callback manager with a langchain tracer
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (containsLangChainTracerLike(callbacks?.handlers) || // Or it's an array with a LangChainTracerLike object within it
    containsLangChainTracerLike(callbacks));
}
function _getWriteReplicasFromEnv() {
    const envVar = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getEnvironmentVariable"])("LANGSMITH_RUNS_ENDPOINTS");
    if (!envVar) return [];
    try {
        const parsed = JSON.parse(envVar);
        if (Array.isArray(parsed)) {
            const replicas = [];
            for (const item of parsed){
                if (typeof item !== "object" || item === null) {
                    console.warn(`Invalid item type in LANGSMITH_RUNS_ENDPOINTS: ` + `expected object, got ${typeof item}`);
                    continue;
                }
                if (typeof item.api_url !== "string") {
                    console.warn(`Invalid api_url type in LANGSMITH_RUNS_ENDPOINTS: ` + `expected string, got ${typeof item.api_url}`);
                    continue;
                }
                if (typeof item.api_key !== "string") {
                    console.warn(`Invalid api_key type in LANGSMITH_RUNS_ENDPOINTS: ` + `expected string, got ${typeof item.api_key}`);
                    continue;
                }
                replicas.push({
                    apiUrl: item.api_url.replace(/\/$/, ""),
                    apiKey: item.api_key
                });
            }
            return replicas;
        } else if (typeof parsed === "object" && parsed !== null) {
            _checkEndpointEnvUnset(parsed);
            const replicas = [];
            for (const [url, key] of Object.entries(parsed)){
                const cleanUrl = url.replace(/\/$/, "");
                if (typeof key === "string") {
                    replicas.push({
                        apiUrl: cleanUrl,
                        apiKey: key
                    });
                } else {
                    console.warn(`Invalid value type in LANGSMITH_RUNS_ENDPOINTS for URL ${url}: ` + `expected string, got ${typeof key}`);
                    continue;
                }
            }
            return replicas;
        } else {
            console.warn("Invalid LANGSMITH_RUNS_ENDPOINTS – must be valid JSON array of " + `objects with api_url and api_key properties, or object mapping url->apiKey, got ${typeof parsed}`);
            return [];
        }
    } catch (e) {
        if ((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["isConflictingEndpointsError"])(e)) {
            throw e;
        }
        console.warn("Invalid LANGSMITH_RUNS_ENDPOINTS – must be valid JSON array of " + "objects with api_url and api_key properties, or object mapping url->apiKey");
        return [];
    }
}
function _ensureWriteReplicas(replicas) {
    // If null -> fetch from env
    if (replicas) {
        return replicas.map((replica)=>{
            if (Array.isArray(replica)) {
                return {
                    projectName: replica[0],
                    updates: replica[1]
                };
            }
            return replica;
        });
    }
    return _getWriteReplicasFromEnv();
}
function _checkEndpointEnvUnset(parsed) {
    if (Object.keys(parsed).length > 0 && (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$env$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getLangSmithEnvironmentVariable"])("ENDPOINT")) {
        throw new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$error$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["ConflictingEndpointsError"]();
    }
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/run_trees.js [app-route] (ecmascript) <locals>", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$run_trees$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/run_trees.js [app-route] (ecmascript)");
;
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/index.js [app-route] (ecmascript) <locals>", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/index.js [app-route] (ecmascript) <locals>");
;
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/index.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "Cache",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompt_cache$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["Cache"],
    "Client",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$client$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["Client"],
    "LS_MESSAGE_VIEW_EXCLUDE",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["LS_MESSAGE_VIEW_EXCLUDE"],
    "PromptCache",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompt_cache$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["PromptCache"],
    "RunTree",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$run_trees$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["RunTree"],
    "__version__",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["__version__"],
    "configureGlobalPromptCache",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompt_cache$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["configureGlobalPromptCache"],
    "getDefaultProjectName",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$project$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getDefaultProjectName"],
    "overrideFetchImplementation",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$fetch$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["overrideFetchImplementation"],
    "promptCacheSingleton",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompt_cache$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["promptCacheSingleton"],
    "uuid7",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__["uuid7"],
    "uuid7FromTime",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["uuid7FromTime"]
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/index.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$client$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/client.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$run_trees$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/run_trees.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$fetch$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/singletons/fetch.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$project$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/project.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/uuid.js [app-route] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$_uuid$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/_uuid.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$utils$2f$prompt_cache$2f$index$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/utils/prompt_cache/index.js [app-route] (ecmascript)");
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/singletons/traceable.js [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "AsyncLocalStorageProviderSingleton",
    ()=>AsyncLocalStorageProviderSingleton,
    "ROOT",
    ()=>ROOT,
    "getCurrentRunTree",
    ()=>getCurrentRunTree,
    "isTraceableFunction",
    ()=>isTraceableFunction,
    "withRunTree",
    ()=>withRunTree
]);
class MockAsyncLocalStorage {
    getStore() {
        return undefined;
    }
    run(_, callback) {
        return callback();
    }
}
const TRACING_ALS_KEY = Symbol.for("ls:tracing_async_local_storage");
const mockAsyncLocalStorage = new MockAsyncLocalStorage();
class AsyncLocalStorageProvider {
    getInstance() {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return globalThis[TRACING_ALS_KEY] ?? mockAsyncLocalStorage;
    }
    initializeGlobalInstance(instance) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (globalThis[TRACING_ALS_KEY] === undefined) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            globalThis[TRACING_ALS_KEY] = instance;
        }
    }
}
const AsyncLocalStorageProviderSingleton = new AsyncLocalStorageProvider();
function getCurrentRunTree(permitAbsentRunTree = false) {
    const runTree = AsyncLocalStorageProviderSingleton.getInstance().getStore();
    if (!permitAbsentRunTree && runTree === undefined) {
        throw new Error("Could not get the current run tree.\n\nPlease make sure you are calling this method within a traceable function and that tracing is enabled.");
    }
    return runTree;
}
function withRunTree(runTree, fn) {
    const storage = AsyncLocalStorageProviderSingleton.getInstance();
    return new Promise((resolve, reject)=>{
        storage.run(runTree, ()=>void Promise.resolve(fn()).then(resolve).catch(reject));
    });
}
const ROOT = Symbol.for("langsmith:traceable:root");
function isTraceableFunction(x) {
    return typeof x === "function" && "langsmith:traceable" in x;
}
}),
"[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/singletons/traceable.js [app-route] (ecmascript) <locals>", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f2e$pnpm$2f$langsmith$40$0$2e$7$2e$5_openai$40$6$2e$42$2e$0_ws$40$8$2e$19$2e$0_zod$40$4$2e$3$2e$6_$5f$ws$40$8$2e$19$2e$0$2f$node_modules$2f$langsmith$2f$dist$2f$singletons$2f$traceable$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/.pnpm/langsmith@0.7.5_openai@6.42.0_ws@8.19.0_zod@4.3.6__ws@8.19.0/node_modules/langsmith/dist/singletons/traceable.js [app-route] (ecmascript)");
;
}),
];

//# sourceMappingURL=dffa6_langsmith_b48c006f._.js.map