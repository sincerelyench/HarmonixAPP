/**
 * Doubao TTS speaker ids aligned with iOS VoiceToneOption / ha2 tts-speaker.ts.
 * Client keeps jupiter ids; FastAPI `/ai/text-to-speech` maps to HTTP uranus.
 */

export const IOS_DEFAULT_TTS_SPEAKER = 'zh_female_vv_jupiter_bigtts'
export const IOS_MALE_TTS_SPEAKER = 'zh_male_yunzhou_jupiter_bigtts'

/** Gender-opposite: male→维维, female→云舟, else 维维. */
export function speakerForUserGender(gender: string | null | undefined): string {
  const g = (gender ?? '').trim().toLowerCase()
  if (g === 'male' || g === 'm' || g === '男') return IOS_DEFAULT_TTS_SPEAKER
  if (g === 'female' || g === 'f' || g === '女') return IOS_MALE_TTS_SPEAKER
  return IOS_DEFAULT_TTS_SPEAKER
}
