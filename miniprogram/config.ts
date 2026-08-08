// config.ts — environment-aware API base URL
//
// WeChat Mini Program exposes __wxConfig.envVersion at runtime:
//   'develop'  — DevTools / local dev (http OK if "不校验合法域名" is checked)
//   'trial'    — uploaded trial version
//   'release'  — production release
//
// Canonical Harmonix API (matches iOS Config.swift / SETUP.md):
//   https://yqchen.blog/ha/api/v1
// Local backend (must include /ha prefix):
//   http://127.0.0.1:8000/ha/api/v1
//
// Override in DevTools console / code:
//   wx.setStorageSync('harmonix_api_base', 'http://127.0.0.1:8000/ha/api/v1')

const ENV = (
  typeof __wxConfig !== 'undefined' ? __wxConfig.envVersion : 'develop'
) as 'develop' | 'trial' | 'release'

/** Production / reachable HTTPS API used by iOS and web. */
export const PRODUCTION_API_BASE = 'https://yqchen.blog/ha/api/v1'

/** Local FastAPI with API_PREFIX=/ha/api/v1 */
export const LOCAL_API_BASE = 'http://127.0.0.1:8000/ha/api/v1'

const STORAGE_OVERRIDE_KEY = 'harmonix_api_base'

function readStorageOverride(): string | null {
  try {
    if (typeof wx === 'undefined' || typeof wx.getStorageSync !== 'function') return null
    const raw = wx.getStorageSync(STORAGE_OVERRIDE_KEY)
    if (typeof raw === 'string' && raw.trim().startsWith('http')) {
      return raw.trim().replace(/\/+$/, '')
    }
  } catch {
    // Ignore storage errors during module init.
  }
  return null
}

function resolveDevelopBase(): string {
  const override = readStorageOverride()
  if (override) return override
  // Default to the same public HTTPS API as iOS so DevTools / real-device
  // debugging works without a local backend. Use storage override for localhost.
  return PRODUCTION_API_BASE
}

const API_BASE_BY_ENV: Record<'develop' | 'trial' | 'release', string> = {
  develop: resolveDevelopBase(),
  trial: PRODUCTION_API_BASE,
  release: PRODUCTION_API_BASE,
}

export const IS_DEV = ENV === 'develop'

export const API_BASE_URL = API_BASE_BY_ENV[ENV] ?? API_BASE_BY_ENV.develop
