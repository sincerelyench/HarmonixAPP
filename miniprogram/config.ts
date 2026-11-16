// config.ts — environment-aware API base URL
//
// WeChat Mini Program exposes __wxConfig.envVersion at runtime:
//   'develop'  — DevTools / local dev (http OK if "不校验合法域名" is checked)
//   'trial'    — uploaded trial version
//   'release'  — production release
//
// Canonical Harmonix API (HTTPS, WeChat request 合法域名):
//   https://yqchen.blog/ha/api/v1
// 裸 IP 的 http://8.216.53.29 不能写进微信合法域名，真机必失败。
// 仅本机调试时再覆盖：
//   wx.setStorageSync('harmonix_api_base', 'http://127.0.0.1:8000/ha/api/v1')
//   例：ssh -N -L 8000:127.0.0.1:18000 root@8.216.53.29
// 本机 HTTP 需在开发者工具勾选「不校验合法域名」。

const ENV = (
  typeof __wxConfig !== 'undefined' ? __wxConfig.envVersion : 'develop'
) as 'develop' | 'trial' | 'release'

/** Production API. HTTPS domain so WeChat trial/release can call it. */
export const PRODUCTION_API_BASE = 'https://yqchen.blog/ha/api/v1'

/** Local FastAPI with API_PREFIX=/ha/api/v1 */
export const LOCAL_API_BASE = 'http://127.0.0.1:8000/ha/api/v1'

const STORAGE_OVERRIDE_KEY = 'harmonix_api_base'

/** Old Tokyo HTTP IP is not a valid WeChat request domain. */
function preferHttps(url: string): string {
  return url.replace(
    /^http:\/\/8\.216\.53\.29\/ha\/api\/v1$/,
    PRODUCTION_API_BASE,
  )
}

function readStorageOverride(): string | null {
  try {
    if (typeof wx === 'undefined' || typeof wx.getStorageSync !== 'function') return null
    const raw = wx.getStorageSync(STORAGE_OVERRIDE_KEY)
    if (typeof raw === 'string' && raw.trim().startsWith('http')) {
      const trimmed = raw.trim().replace(/\/+$/, '')
      const normalized = preferHttps(trimmed)
      if (normalized !== trimmed) {
        try {
          wx.setStorageSync(STORAGE_OVERRIDE_KEY, normalized)
        } catch {
          // still use the rewritten URL this session
        }
      }
      return normalized
    }
  } catch {
    // Ignore storage errors during module init.
  }
  return null
}

function resolveBase(): string {
  const override = readStorageOverride()
  if (override) return override
  // DevTools、体验版、正式版都走线上 HTTPS。本机只在显式 storage 覆盖时使用。
  return PRODUCTION_API_BASE
}

const API_BASE_BY_ENV: Record<'develop' | 'trial' | 'release', string> = {
  develop: resolveBase(),
  trial: resolveBase(),
  release: resolveBase(),
}

export const IS_DEV = ENV === 'develop'

export const API_BASE_URL = API_BASE_BY_ENV[ENV] ?? API_BASE_BY_ENV.develop
