// Stable Harmonix login identity.
//
// When the API has no WECHAT_* credentials, `code` is the openid. A fresh
// wx.login() code is therefore a brand-new user, and the previous profile,
// traits, and chat stay on the old id. Persist one code and reuse it.
// When the API returns identity_mode=wechat, the openid comes from WeChat
// and the one-time code must not be stored.

export const STABLE_OPENID_KEY = 'harmonix_stable_openid'

export function readStableOpenId(): string {
  try {
    const raw = wx.getStorageSync(STABLE_OPENID_KEY)
    if (typeof raw === 'string' && raw.trim()) return raw.trim()
  } catch {
    // ignore
  }
  return ''
}

export function writeStableOpenId(code: string): void {
  const trimmed = code.trim()
  if (!trimmed) return
  try {
    wx.setStorageSync(STABLE_OPENID_KEY, trimmed)
  } catch {
    // ignore
  }
}

export function clearStableOpenId(): void {
  try {
    wx.removeStorageSync(STABLE_OPENID_KEY)
  } catch {
    // ignore
  }
}

/** One stable dev openid for this install. Never mint a new one per launch. */
export function ensureDevOpenId(): string {
  const existing = readStableOpenId()
  if (existing) return existing
  const created = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
  writeStableOpenId(created)
  return created
}

export function rememberIdentity(code: string, identityMode?: string): void {
  if (identityMode === 'wechat') {
    clearStableOpenId()
    return
  }
  writeStableOpenId(code)
}
