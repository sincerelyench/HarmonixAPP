#include <metal_stdlib>
#include <SwiftUI/SwiftUI_Metal.h>

using namespace metal;

static float hash21(float2 p) {
    p = fract(p * float2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

static float noise2d(float2 p) {
    float2 i = floor(p);
    float2 f = fract(p);

    float a = hash21(i);
    float b = hash21(i + float2(1.0, 0.0));
    float c = hash21(i + float2(0.0, 1.0));
    float d = hash21(i + float2(1.0, 1.0));

    float2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

static float fbm(float2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    float frequency = 1.0;

    for (int i = 0; i < 4; i++) {
        value += amplitude * noise2d(p * frequency);
        frequency *= 2.02;
        amplitude *= 0.5;
    }

    return value;
}

static float smoothCloud(float2 p, float time, float energy, float speed) {
    float2 slowDrift = float2(time * (0.025 + speed * 0.08), -time * (0.014 + speed * 0.05));
    float macro = fbm(p * (0.48 + energy * 0.08) + slowDrift * 0.6 + float2(-4.8, 2.4));
    float broad = fbm(p * (0.72 + energy * 0.12) + slowDrift);
    float medium = fbm(p * (1.08 + energy * 0.18) - slowDrift * 1.35 + float2(5.2, -3.4));
    float soft = mix(macro, broad, 0.58);
    soft = mix(soft, medium, 0.22);
    return smoothstep(0.3, 0.78, soft);
}

static float softBlob(float2 p, float2 center, float2 stretch, float softness) {
    float2 delta = (p - center) * stretch;
    return exp(-length(delta) * softness);
}

static float softBand(float y, float center, float width) {
    return exp(-pow((y - center) / max(width, 0.001), 2.0));
}

static float verticalBias(float y, float start, float end) {
    return smoothstep(start, end, y);
}

[[ stitchable ]]
half4 voiceOrbMaterial(
    float2 position,
    half4 currentColor,
    float2 size,
    float time,
    float energy,
    float speed,
    float contrast,
    float bottomDensity,
    float paletteShift,
    float motionWarp,
    float motionFlow,
    float motionLift
) {
    float2 uv = position / size;
    float2 centered = uv * 2.0 - 1.0;
    centered.x *= size.x / max(size.y, 1.0);

    float radius = length(centered);
    float edgeMask = 1.0 - smoothstep(0.66, 1.0, radius);
    if (edgeMask <= 0.001) {
        return half4(0.0);
    }

    float warpStrength = motionWarp * (0.08 + energy * 0.05);
    float flowBoost = motionFlow * 0.18;
    float verticalLift = motionLift * 0.06;

    float t = time * (0.07 + speed * 0.28 + flowBoost);
    float2 drift = float2(t * (0.36 + motionFlow * 0.12), -t * (0.12 + motionFlow * 0.05));
    float2 warpSample = centered * (1.05 + energy * 0.34 + warpStrength * 0.7) + drift;
    float2 warp = float2(
        fbm(warpSample + float2(0.0, 1.7)),
        fbm(warpSample + float2(2.3, -0.9))
    ) - 0.5;

    float2 cloudUV = centered * (0.92 + energy * 0.14 + warpStrength * 0.16);
    cloudUV.y += verticalLift;
    cloudUV += warp * (0.12 + energy * 0.07 + motionWarp * 0.06);
    float mist = smoothCloud(cloudUV, t, energy, speed);
    float layeredMist = smoothCloud(cloudUV + float2(3.6, -2.8), t * 0.82, energy, speed * 0.9);
    float body = mix(mist, layeredMist, 0.22 + contrast * 0.08);

    float centerFullness = smoothstep(1.04, 0.0, radius);
    float lowerDeposit = smoothstep(-0.06 - verticalLift * 0.7, 0.9, centered.y + body * 0.04 + motionFlow * 0.02) * centerFullness;
    float upperLight = smoothstep(0.5, -0.46, centered.y - body * 0.03 - verticalLift * 1.2);
    float bottomFocus = verticalBias(centered.y, 0.04, 0.82) * centerFullness;
    float topFocus = 1.0 - verticalBias(centered.y, -0.48, -0.02);

    float highlightPatch = softBlob(centered, float2(-0.16, -0.3), float2(0.72, 1.0), 1.54);
    float secondaryPatch = softBlob(centered, float2(0.04, -0.12), float2(0.7, 0.9), 1.7);
    float topVeil = softBlob(centered, float2(0.0, -0.64 - verticalLift * 1.6), float2(0.34, 0.62), 1.2) * topFocus;
    float upperWash = softBand(centered.y, -0.46, 0.22) * topFocus * centerFullness;
    float lowerMass = softBlob(centered, float2(0.0, 0.66 - verticalLift * 0.42), float2(0.58, 0.4), 1.06) * lowerDeposit * bottomFocus;
    float lowerCore = softBlob(centered, float2(0.03, 0.78 - verticalLift * 0.3), float2(0.5, 0.34), 0.94) * lowerDeposit * bottomFocus;
    float horizonBand = softBand(centered.y, 0.22, 0.24) * centerFullness;

    float density = body * (0.44 + contrast * 0.12);
    density += layeredMist * 0.08;
    density += lowerMass * bottomDensity * (0.5 + motionFlow * 0.08);
    density += lowerCore * bottomDensity * (0.44 + motionFlow * 0.06);
    density += upperLight * 0.03 + highlightPatch * 0.025 + secondaryPatch * 0.012 + topVeil * (0.08 + motionLift * 0.01) + upperWash * 0.04 + horizonBand * 0.03;
    density = smoothstep(0.2, 0.86, density);

    float rimFade = smoothstep(0.58, 0.96, radius);
    float rimCloudLoss = mix(1.0, 0.8 + body * 0.14 + topVeil * 0.03, rimFade);
    density *= edgeMask * rimCloudLoss;

    float3 warmWhite = float3(0.86, 0.9, 0.97);
    float3 sky = mix(float3(0.58, 0.74, 0.98), float3(0.54, 0.7, 0.96), paletteShift);
    float3 hazeBlue = mix(float3(0.38, 0.62, 0.94), float3(0.48, 0.58, 0.9), paletteShift * 0.7);
    float3 deepBlue = mix(float3(0.09, 0.28, 0.75), float3(0.2, 0.3, 0.76), paletteShift * 0.7);

    float softMix = clamp(upperLight * 0.22 + highlightPatch * 0.03 + secondaryPatch * 0.012 + topVeil * 0.12 + upperWash * 0.05 + (1.0 - lowerDeposit) * 0.04, 0.0, 1.0);
    float lowerMix = clamp(lowerMass * (1.12 + energy * 0.16) + lowerCore * 1.04 + density * 0.08, 0.0, 1.0);
    float midMix = clamp(body * 0.14 + upperLight * 0.015 + horizonBand * 0.04, 0.0, 1.0);

    float3 sourceBase = float3(currentColor.r, currentColor.g, currentColor.b);
    float3 color = mix(warmWhite, sky, softMix);
    color = mix(color, hazeBlue, midMix * 0.52);
    color = mix(color, deepBlue, lowerMix);
    color = mix(color, warmWhite, highlightPatch * 0.01 + secondaryPatch * 0.004 + topVeil * 0.03 + upperWash * 0.014);
    color = mix(sourceBase, color, 0.9);

    float softBloom = smoothstep(0.24, 0.94, density);
    color += warmWhite * (highlightPatch * 0.002 + secondaryPatch * 0.001 + topVeil * 0.002 + upperWash * 0.001);
    color += sky * (softBloom * 0.003);

    float coreAlpha = smoothstep(0.16, 0.8, density);
    float alpha = coreAlpha * edgeMask;
    alpha *= (1.0 - rimFade * 0.35);
    alpha *= smoothstep(0.22, 0.5, density + lowerMass * 0.06 + lowerCore * 0.06);
    alpha = clamp(alpha * 0.92, 0.0, 1.0);

    return half4(half3(color), half(alpha));
}
