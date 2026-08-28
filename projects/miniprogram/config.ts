// config.ts — ha2 API base URL
//
// Production ha2 is served under /ha2 on yqchen.blog.
// API routes live at: https://yqchen.blog/ha2/api/...
//
// Local Next.js (projects/): prefer 5000; on macOS AirPlay often forces 5001 → http://127.0.0.1:5001/api
//
// Override in DevTools:
//   wx.setStorageSync('ha2_api_base', 'http://127.0.0.1:5001/api')

const ENV = (
  typeof __wxConfig !== 'undefined' ? __wxConfig.envVersion : 'develop'
) as 'develop' | 'trial' | 'release'

/** Deployed ha2 Next.js API (same backend the web app uses). */
export const PRODUCTION_API_BASE = 'https://yqchen.blog/ha2/api'

/** Local ha2 Next.js (projects/) without NEXT_PUBLIC_BASE_PATH. */
export const LOCAL_API_BASE = 'http://127.0.0.1:5001/api'

const STORAGE_OVERRIDE_KEY = 'ha2_api_base'

function readStorageOverride(): string | null {
  try {
    if (typeof wx === 'undefined' || typeof wx.getStorageSync !== 'function') return null
    const raw = wx.getStorageSync(STORAGE_OVERRIDE_KEY)
    if (typeof raw === 'string' && raw.trim().startsWith('http')) {
      return raw.trim().replace(/\/+$/, '')
    }
  } catch {
    // ignore
  }
  return null
}

function resolveDevelopBase(): string {
  const override = readStorageOverride()
  if (override) return override
  // Default to production so DevTools / real device work without local Next.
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
export const HA2_DEMO_LOGIN = '111@111'
export const HA2_DEMO_PASSWORD = '111111'
