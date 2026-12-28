/**
 * Doubao TTS speaker ids — mirrors projects/src/lib/tts-speaker.ts.
 * Client keeps iOS jupiter ids; ha2 `/tts` maps to HTTP uranus.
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
