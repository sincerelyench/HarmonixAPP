/** iOS VoiceToneOption ids. Server maps jupiter → HTTP uranus. */

export const IOS_DEFAULT_TTS_SPEAKER = 'zh_female_vv_jupiter_bigtts'
export const IOS_MALE_TTS_SPEAKER = 'zh_male_yunzhou_jupiter_bigtts'

/** Male hears 维维, female hears 云舟, unknown hears 维维. */
export function speakerForUserGender(gender: string | null | undefined): string {
  const value = (gender ?? '').trim().toLowerCase()
  if (value === 'female' || value === 'f' || value === '女') return IOS_MALE_TTS_SPEAKER
  return IOS_DEFAULT_TTS_SPEAKER
}

/** Keep spoken replies short enough for one synthesis. */
export function spokenReply(text: string): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim()
  if (clean.length <= 180) return clean
  const cut = clean.slice(0, 180)
  const end = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('！'), cut.lastIndexOf('？'))
  return end >= 12 ? cut.slice(0, end + 1) : cut
}
