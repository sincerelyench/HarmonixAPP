/**
 * Client-safe Doubao TTS speakers aligned with iOS `VoiceToneOption`.
 * Keep in sync with `ios/.../VoiceToneOption.swift` and
 * `DOUBAO_REALTIME_TTS_SPEAKER` / backend Settings default (维维).
 *
 * iOS realtime dialog uses `*_jupiter_bigtts`. HTTP `/api/v3/tts/unidirectional`
 * with `seed-tts-2.0` requires the TTS 2.0 `*_uranus_bigtts` equivalents —
 * see `toHttpTtsSpeaker`. Passing jupiter ids to HTTP yields
 * `55000000 resource ID is mismatched` → wrong browser TTS fallback.
 */

/** iOS `VoiceToneOption.default` / 维维 — female (realtime dialog) */
export const IOS_DEFAULT_TTS_SPEAKER = "zh_female_vv_jupiter_bigtts";

/** iOS 云舟 — clear male counterpart for gender-opposite web TTS */
export const IOS_MALE_TTS_SPEAKER = "zh_male_yunzhou_jupiter_bigtts";

/** Optional iOS tones (not used as web defaults; listed for parity docs) */
export const IOS_TTS_SPEAKERS = {
  vv: "zh_female_vv_jupiter_bigtts",
  xiaohe: "zh_female_xiaohe_jupiter_bigtts",
  yunzhou: "zh_male_yunzhou_jupiter_bigtts",
  xiaotian: "zh_male_xiaotian_jupiter_bigtts",
} as const;

/**
 * Map iOS realtime `*_jupiter_bigtts` VoiceToneOption ids to HTTP TTS 2.0
 * `*_uranus_bigtts` speakers for `seed-tts-2.0`.
 * Unknown ids pass through unchanged.
 */
export const IOS_TO_HTTP_TTS_SPEAKER: Record<string, string> = {
  zh_female_vv_jupiter_bigtts: "zh_female_vv_uranus_bigtts",
  zh_female_xiaohe_jupiter_bigtts: "zh_female_xiaohe_uranus_bigtts",
  // 云舟 2.0 HTTP id (not zh_male_yunzhou_uranus_bigtts)
  zh_male_yunzhou_jupiter_bigtts: "zh_male_m191_uranus_bigtts",
  // 小天 2.0 HTTP id
  zh_male_xiaotian_jupiter_bigtts: "zh_male_taocheng_uranus_bigtts",
};

export function toHttpTtsSpeaker(voice: string | null | undefined): string {
  const id = (voice ?? "").trim() || IOS_DEFAULT_TTS_SPEAKER;
  return IOS_TO_HTTP_TTS_SPEAKER[id] ?? id;
}

/**
 * Web AI TTS: opposite-sex speaker relative to the logged-in user.
 * Returns iOS VoiceToneOption ids (jupiter); `/api/tts` maps to HTTP uranus.
 * - male → 维维 (female)
 * - female → 云舟 (male)
 * - unknown/other → iOS default 维维
 */
export function speakerForUserGender(
  gender: string | null | undefined,
): string {
  const g = (gender ?? "").trim().toLowerCase();
  if (g === "male" || g === "m" || g === "男") {
    return IOS_DEFAULT_TTS_SPEAKER;
  }
  if (g === "female" || g === "f" || g === "女") {
    return IOS_MALE_TTS_SPEAKER;
  }
  return IOS_DEFAULT_TTS_SPEAKER;
}
