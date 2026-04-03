// config.ts — environment-aware API base URL
//
// WeChat Mini Program exposes __wxConfig.envVersion at runtime:
//   'develop'  — DevTools / local dev (http OK if "不校验合法域名" is checked)
//   'trial'    — uploaded trial version
//   'release'  — production release
//
// Fill STAGING_API and PROD_API with your real HTTPS domains before trial/release.
// P0-04 (TODO): set these values before submitting to WeChat for review.

const ENV = (
  typeof __wxConfig !== 'undefined' ? __wxConfig.envVersion : 'develop'
) as 'develop' | 'trial' | 'release'

const API_BASE_BY_ENV: Record<'develop' | 'trial' | 'release', string> = {
  develop: 'http://127.0.0.1:8000/api/v1',
  trial:   'https://api.harmonix.app/api/v1',   // TODO: replace with real staging domain
  release: 'https://api.harmonix.app/api/v1',   // TODO: replace with real production domain
}

export const IS_DEV = ENV === 'develop'

export const API_BASE_URL = API_BASE_BY_ENV[ENV] ?? API_BASE_BY_ENV.develop
