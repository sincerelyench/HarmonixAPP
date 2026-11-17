// config.ts — environment-aware API base URL
//
// WeChat Mini Program exposes __wxConfig.envVersion at runtime:
//   'develop'  — DevTools / local dev (http OK if "不校验合法域名" is checked)
//   'trial'    — uploaded trial version
//   'release'  — production release
//
// Canonical Harmonix API for develop / trial / release
// (Tokyo CVM nginx :80 → FastAPI :18000):
//   http://8.216.53.29/ha/api/v1
// 历史域名会改写成上面的地址（ICP 未备案时外网 HTTPS 会被拦截）:
//   https://yqchen.blog/ha/api/v1
// Local backend / SSH tunnel (explicit override only):
//   http://127.0.0.1:8000/ha/api/v1
//   例：ssh -N -L 8000:127.0.0.1:18000 root@8.216.53.29
//
// Override in DevTools console / code:
//   wx.setStorageSync('harmonix_api_base', 'http://127.0.0.1:8000/ha/api/v1')

const ENV = (
  typeof __wxConfig !== 'undefined' ? __wxConfig.envVersion : 'develop'
) as 'develop' | 'trial' | 'release'

/** Production / reachable public API (Tokyo CVM HTTP; DevTools 须不校验合法域名). */
export const PRODUCTION_API_BASE = 'http://8.216.53.29/ha/api/v1'

/** Local FastAPI with API_PREFIX=/ha/api/v1 */
export const LOCAL_API_BASE = 'http://127.0.0.1:8000/ha/api/v1'

const STORAGE_OVERRIDE_KEY = 'harmonix_api_base'

/** Stored yqchen HTTPS rewrites to the one FastAPI origin. */
function preferCanonicalFastApi(url: string): string {
  return url.replace(
    /^https?:\/\/(?:www\.)?yqchen\.blog\/ha\/api\/v1$/,
    PRODUCTION_API_BASE,
  )
}

function readStorageOverride(): string | null {
  try {
    if (typeof wx === 'undefined' || typeof wx.getStorageSync !== 'function') return null
    const raw = wx.getStorageSync(STORAGE_OVERRIDE_KEY)
    if (typeof raw === 'string' && raw.trim().startsWith('http')) {
      const normalized = preferCanonicalFastApi(raw.trim().replace(/\/+$/, ''))
      if (normalized !== raw.trim().replace(/\/+$/, '')) {
        try {
          wx.setStorageSync(STORAGE_OVERRIDE_KEY, normalized)
        } catch {
          // ignore persist failure; still use rewritten URL this session
        }
      }
      return normalized
    }
  } catch {
    // Ignore storage errors during module init.
  }
  return null
}

function resolveDevelopBase(): string {
  const override = readStorageOverride()
  if (override) return override
  // develop / trial / release 默认同一 FastAPI。本机隧道：
  // wx.setStorageSync('harmonix_api_base', LOCAL_API_BASE)
  // DevTools 需勾选「不校验合法域名」。
  return PRODUCTION_API_BASE
}

const API_BASE_BY_ENV: Record<'develop' | 'trial' | 'release', string> = {
  develop: resolveDevelopBase(),
  trial: PRODUCTION_API_BASE,
  release: PRODUCTION_API_BASE,
}

export const IS_DEV = ENV === 'develop'

export const API_BASE_URL = API_BASE_BY_ENV[ENV] ?? API_BASE_BY_ENV.develop
