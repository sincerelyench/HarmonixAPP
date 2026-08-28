// utils/constants.ts — shared constants used across mini program pages and API files

/** Storage key written by Intro page after user completes Step 4 + consent modal.
 * Checked by discover.ts IntroGate on every app launch.
 * Must stay in sync with: intro.ts, discover.ts, and agent-error-prevention.md §12.
 */
export const INTRO_STORAGE_KEY = 'harmonix_intro_seen'

/** User agreed to 《用户服务协议》+《隐私政策》 before PII / wx.login.
 * Must stay in sync with: app.ts, intro.ts, utils/legalContent.ts.
 */
export { PRIVACY_STORAGE_KEY } from './legalContent'
