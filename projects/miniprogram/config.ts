// config.ts — ha2 API base URL
//
// Production HTTPS:
//   https://yqchen.blog/ha2/api
// Tokyo CVM HTTP fallback (rewritten to HTTPS if stored):
//   http://8.216.53.29/ha2/api
//   http://8.216.53.29:9000/ha2/api
//
// Local Next.js (projects/): `pnpm dev` prefers :5000; macOS AirPlay → :5001
//   → http://127.0.0.1:5001/api（设置页「使用本机」）
// 若 /llm/chat 在 webpack 下 500（coze-sdk __webpack_require__.add），用：
//   HA2_USE_TURBOPACK=1 pnpm dev
//
// Override in DevTools / 设置页:
//   wx.setStorageSync('ha2_api_base', 'https://yqchen.blog/ha2/api')

const ENV = (
  typeof __wxConfig !== 'undefined' ? __wxConfig.envVersion : 'develop'
) as 'develop' | 'trial' | 'release'

/** Deployed ha2 Next.js API (HTTPS). */
export const PRODUCTION_API_BASE = 'https://yqchen.blog/ha2/api'

/** Local ha2 Next.js (projects/) without NEXT_PUBLIC_BASE_PATH. */
export const LOCAL_API_BASE = 'http://127.0.0.1:5001/api'

const STORAGE_OVERRIDE_KEY = 'ha2_api_base'

/** Old Tokyo HTTP / :9000 URLs rewrite to production HTTPS. */
function preferProductionHttps(url: string): string {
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
      const normalized = preferProductionHttps(raw.trim().replace(/\/+$/, ''))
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
  // DevTools：默认已部署 HTTPS。正式发布须在公众平台配置 request 合法域名 yqchen.blog。
  // 本机 Next：设置页「使用本机」或 wx.setStorageSync('ha2_api_base', LOCAL_API_BASE)
  return PRODUCTION_API_BASE
}

const API_BASE_BY_ENV: Record<'develop' | 'trial' | 'release', string> = {
  develop: resolveDevelopBase(),
  trial: PRODUCTION_API_BASE,
  release: PRODUCTION_API_BASE,
}

export const IS_DEV = ENV === 'develop'

export const API_BASE_URL = API_BASE_BY_ENV[ENV] ?? API_BASE_BY_ENV.develop

/** Site origin for static assets (strip trailing `/api`). */
export function ha2SiteOrigin(): string {
  return API_BASE_URL.replace(/\/api\/?$/, '')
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
/** Removed (HX-19). Kept only so old references fail loudly if imported. */
export const HA2_DEMO_LOGIN = ''
export const HA2_DEMO_PASSWORD = ''
