// config.ts — ha2 miniprogram API base URL
//
// Default (develop / trial / release): Harmonix FastAPI
//   http://8.216.53.29/ha/api/v1
//
// Local Next.js override (settings 「使用本机」 / ha2_api_base):
//   http://127.0.0.1:5001/api
//   `pnpm dev` prefers :5000; macOS AirPlay → :5001.
//   若 /llm/chat 在 webpack 下 500（coze-sdk __webpack_require__.add），用：
//   HA2_USE_TURBOPACK=1 pnpm dev
//
// Stale stored Tokyo ha2 bases are rewritten to the FastAPI default:
//   http://8.216.53.29/ha2/api
//   http://8.216.53.29:9000/ha2/api
//
// Override in DevTools / 设置页:
//   wx.setStorageSync('ha2_api_base', 'http://8.216.53.29/ha/api/v1')

const ENV = (
  typeof __wxConfig !== 'undefined' ? __wxConfig.envVersion : 'develop'
) as 'develop' | 'trial' | 'release'

/** Deployed Harmonix FastAPI (Tokyo CVM nginx :80 → :18000). */
export const PRODUCTION_API_BASE = 'http://8.216.53.29/ha/api/v1'

/** Local ha2 Next.js (projects/) without NEXT_PUBLIC_BASE_PATH. */
export const LOCAL_API_BASE = 'http://127.0.0.1:5001/api'

const STORAGE_OVERRIDE_KEY = 'ha2_api_base'

/** Stale Tokyo ha2 `/ha2/api` bases rewrite to the FastAPI default. */
function preferFastApiDefault(url: string): string {
  return url.replace(
    /^http:\/\/8\.216\.53\.29(?::9000)?\/ha2\/api$/,
    PRODUCTION_API_BASE,
  )
}

function readStorageOverride(): string | null {
  try {
    if (typeof wx === 'undefined' || typeof wx.getStorageSync !== 'function') return null
    const raw = wx.getStorageSync(STORAGE_OVERRIDE_KEY)
    if (typeof raw === 'string' && raw.trim().startsWith('http')) {
      const normalized = preferFastApiDefault(raw.trim().replace(/\/+$/, ''))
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
    // ignore
  }
  return null
}

function resolveDevelopBase(): string {
  const override = readStorageOverride()
  if (override) return override
  // DevTools：默认东京 Harmonix FastAPI。本机 Next：设置页「使用本机」
  // 或 wx.setStorageSync('ha2_api_base', LOCAL_API_BASE)
  return PRODUCTION_API_BASE
}

const API_BASE_BY_ENV: Record<'develop' | 'trial' | 'release', string> = {
  develop: resolveDevelopBase(),
  trial: PRODUCTION_API_BASE,
  release: PRODUCTION_API_BASE,
}

export const IS_DEV = ENV === 'develop'

export const API_BASE_URL = API_BASE_BY_ENV[ENV] ?? API_BASE_BY_ENV.develop

/** Site origin for static assets (strip a trailing API prefix). */
export function ha2SiteOrigin(): string {
  return API_BASE_URL.replace(/\/ha\/api\/v1\/?$/, '').replace(/\/api\/?$/, '')
}

/** Resolve match photo (or other public) paths for <image src>. */
export function resolveHa2AssetUrl(pathOrUrl: string | undefined | null): string {
  if (!pathOrUrl) return ''
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl
  const origin = ha2SiteOrigin()
  if (pathOrUrl.startsWith('/')) return `${origin}${pathOrUrl}`
  return `${origin}/${pathOrUrl}`
}

/** Demo account (same as ha2 web). */
export const HA2_DEMO_LOGIN = '111@111'
export const HA2_DEMO_PASSWORD = '111111'
