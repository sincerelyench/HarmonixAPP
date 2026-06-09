# Agent Error Prevention Playbook

Purpose: record recurring mistakes and mandatory prevention steps so future agent runs avoid repeat failures.

## Mandatory pre-read rule

Before any code edit, agent must read in order:

1. `docs/agent-error-prevention.md` (this file)
2. `docs/system-context-l1.md`
3. `docs/system-context-l2.md`

If a task conflicts with these docs, update docs first or document exception in PR/commit notes.

## Current client platform (mandatory)

- Active client debugging platform is now **native iOS on real device**.
- Do not assume local backend `127.0.0.1` is reachable from iPhone.
- Ignore `miniprogram/` by default unless the user explicitly asks for mini program work.
- For iOS network failures, check base URL/domain reachability before changing business logic.

## Known mistakes and prevention

### 1) Mistake: demo fallbacks made behavior look fake

- Symptom: onboarding appeared random or overly generic.
- Root cause: fallback heuristics masked AI failures.
- Prevention:
  - critical onboarding path must use real AI extraction or explicit failure
  - if unavailable, return clear error and retry UX

### 2) Mistake: demo user IDs/messages inconsistent

- Symptom: logs/docs mention wrong quick users (`202/303`) while UI uses others.
- Root cause: stale copy after data changes.
- Prevention:
  - keep one canonical quick-user range in UI/docs/scripts
  - when changing quick users, update `frontend/src/App.tsx`, seed script logs, and docs together

### 3) Mistake: script success assumed without service readiness

- Symptom: demo scripts fail with 5xx due to unavailable dependencies.
- Root cause: missing readiness checks and retries.
- Prevention:
  - verify backend health before scripted flow
  - use bounded retries for transient AI/network errors in demo scripts

### 4) Mistake: docs too long for quick agent context

- Symptom: agents spend tokens rediscovering architecture.
- Root cause: no compressed L1/L2 context docs.
- Prevention:
  - maintain concise L1/L2 docs
  - require read order at task start

### 5) Mistake: Doubao endpoint/model mismatch causes 404/401

- Symptom: onboarding fails with `404 Resource not found` or `401 invalid api key`, UI shows AI unavailable.
- Root cause: Ark endpoint/model mismatch, Speech endpoint mismatch, or wrong Doubao credential scope.
- Prevention:
  - use `DOUBAO_BASE_URL` + `DOUBAO_API_KEY` for chat/embedding only
  - use `DOUBAO_LLM_MODEL` and `DOUBAO_EMBEDDING_MODEL` with `DOUBAO_EMBEDDING_DIM=2048`
  - use `DOUBAO_SPEECH_*` for `/ai/speech-to-text`
  - use `DOUBAO_REALTIME_*` for `/voice/*` `companion` / `onboarding`
  - use `DOUBAO_SAUC_ASR_*` for `/voice/*` `listening_record`

### 6) Mistake: editing onboarding flow without updating the full P0 demo quad

- Symptom: Welcome/Onboarding/OnboardingReview pages diverge from seed script, demo guide, and App.tsx quick users.
- Root cause: P0 introduced four tightly coupled pieces — `Welcome`, `ConsentModal`, `Onboarding` (counsellor-paced), `OnboardingReview` — but agents edited one in isolation.
- Prevention:
  - treat `Welcome` → `ConsentModal` → `Onboarding` → `OnboardingReview` as one atomic unit
  - any change to this flow must be reflected in `seed_demo.py`, `demo_three_users_flow.py`, `onboarding-demo.md`, and `App.tsx` quick users at the same time

### 7) Mistake: adding fixed-step logic back to counsellor-paced onboarding

- Symptom: onboarding reverts to a rigid 5-question script instead of open dialogue with nudge chips.
- Root cause: old pattern was 5 hard-coded steps; P0 replaced it with open-ended flow.
- Prevention:
  - `Onboarding` must never enforce a fixed question sequence
  - extract button must only appear after ≥ 2 user messages, not after a fixed step count
  - nudge chips are suggestions only (max 2 per turn); user is never forced to use them

### 8) Mistake: P1 sub-tab "收到的心动" backed by wrong endpoint

- Symptom: received-interests list is empty or returns the wrong user's data.
- Root cause: reusing the main match list endpoint instead of the dedicated received-interests endpoint.
- Prevention:
  - "收到的心动" must call `GET /api/v1/match/{user_id}/received-interests` exclusively
  - main match list (`GET /api/v1/match/{user_id}`) is for "合拍候选" only
  - never merge these two data sources into a single query

### 9) Mistake: Decision page mutual banner missing after both sides confirm

- Symptom: Decision page shows no banner even when match `status = mutual`.
- Root cause: frontend Decision component checked eligibility rules instead of match status directly.
- Prevention:
  - mutual banner must trigger on `match.status === 'mutual'`, not on eligibility conditions
  - heartbeat button copy changes to "确认心动，开始专属旅程" when status is `mutual`
  - these are purely frontend display rules; no backend change required

### 10) Mistake: mini program template expressions used unsupported filters

- Symptom: page renders fail or display raw expression (e.g., `| toFixed(0)` in WXML).
- Root cause: WXML does not support Vue-style pipe filters.
- Prevention:
  - format display values in page/component TS first (e.g., `scoreText`), bind preformatted text in WXML.

### 11) Mistake: custom tab bar switched to page not present in `tabBar.list`

- Symptom: `wx.switchTab` fails silently or cannot navigate to the intended tab page.
- Root cause: dynamic custom tab bar included a page (e.g., `pages/chat/chat`) missing from `app.json` `tabBar.list`.
- Prevention:
  - all pages used by `wx.switchTab` must be declared in `app.json` `tabBar.list`, even if hidden by custom rendering logic.

### 12) Mistake: editing Intro flow without treating it as an atomic unit

- Symptom: Intro steps, ConsentModal, IntroGate, and `INTRO_STORAGE_KEY` fall out of sync — e.g. gate checks a different key than what Intro writes, or modal fires at the wrong step.
- Root cause: P3 replaced `Welcome` with a 4-step `Intro`. The unit now has four tightly coupled pieces.
- Prevention:
  - Treat `Intro.tsx` (4 steps + profile form) → `ConsentModal` (Step 4 CTA) → `localStorage["harmonix_intro_seen"]` write → `IntroGate` check as one atomic unit. Any change to one must be reflected in all.
  - `INTRO_STORAGE_KEY` is exported from `Intro.tsx` and imported by `App.tsx`. Never hardcode the string in two places.
  - If the storage key changes, update `Intro.tsx`, `App.tsx`, and the mini program port together.
  - When `onboarding_stage` backend sync is implemented (open TODO), add it here as a fifth piece of the unit.

### 13) Mistake: breaking companion / onboarding service isolation

- Symptom: companion chat session leaks into onboarding state, or vice versa — e.g. onboarding topics appear in companion history, or companion session count interferes with onboarding Redis TTL.
- Root cause: both services use Redis and SSE; they look similar and it is tempting to share helpers.
- Prevention:
  - Companion service (`companion_service.py`) and onboarding chat service (`onboard_chat_service.py`) must remain fully isolated: different Redis key prefixes, different system prompts, different session management logic.
  - Companion Redis keys: `companion_session:{session_id}` and `companion_index:{user_id}`.
  - Onboarding Redis key: `onboard_session:{user_id}`.
  - Never read or write across these key namespaces.
  - Companion sessions are keyed by UUID `session_id` (one user → many sessions). Onboarding is keyed by `user_id` (one active session per user). Do not conflate these models.
  - SSE event protocol (`delta`/`meta`/`done`/`error`) is shared by convention only; the payload schemas differ. Do not assume companion and onboarding `meta` fields are identical.

### 14) Mistake: Custom TabBar in WeChat Mini Program obscures bottom content

- Symptom: The bottom area of scrollable pages or fixed bottom elements (like chat input bars) are hidden behind the custom TabBar and cannot be scrolled into view or interacted with.
- Root cause: WeChat Mini Program custom TabBars use `position: fixed` or `absolute` and overlay the page content. Standard `env(safe-area-inset-bottom)` only accounts for the OS home indicator, not the TabBar height itself.
- Prevention:
  - For any page that is part of the TabBar (`app.json` -> `tabBar.list`), ensure the main scrollable area or fixed bottom elements have enough padding/margin to clear the TabBar.
  - Add `calc({TabBarHeight}rpx + env(safe-area-inset-bottom))` to the `padding-bottom` of the scroll-view or the `bottom`/`margin-bottom` of fixed elements. For example, if the TabBar is 100rpx tall, use `calc(116rpx + env(safe-area-inset-bottom))` or `120rpx` for a safe margin.
  - Test this explicitly on pages like Chat, Discover, and Profile.

### 15) Mistake: iOS device uses localhost API base

- Symptom: UI popup shows "Could not connect to the server." or 网络连接失败.
- Root cause: dev base URL set to `http://127.0.0.1:8000`, which points to the iPhone itself, not the Mac backend.
- Prevention:
  - treat iOS real device as primary debugging client
  - in develop mode on real devices, default API base to a reachable HTTPS domain
  - keep localhost base only for DevTools simulator/local machine workflows

### 16) Mistake: adding another independent AI chat ledger

- Symptom: a new AI feature appears to work locally but history continuity breaks across onboarding, companion, and voice surfaces.
- Root cause: implementing feature-specific chat storage instead of writing to the canonical unified AI conversation model.
- Prevention:
  - accepted target architecture is `ai_sessions` + `ai_turns` as the canonical AI conversation ledger
  - do not add a new long-term AI chat store in Redis, Postgres, or client state without a new ADR
  - during migration, treat current onboarding/companion/voice ledgers as transitional only
  - if a feature needs realtime behavior, separate transport/control-plane concerns from canonical history storage

### 17) Mistake: treating voice UI as a second chat history page

- Symptom: voice screen shows subtitles, message history, summary, and status blocks all at once, while the main chat surface also exists elsewhere.
- Root cause: mixing live voice interaction responsibilities with canonical history responsibilities in one page.
- Prevention:
  - unified history should appear in the primary chat page only
- `VoiceChatView` should be a live voice/subtitle surface, not a second transcript/history product
- committed final turns may be stored canonically, but live partials should remain presentation-only

### 18) Mistake: iOS stale token never recovers after backend token invalidation

- Symptom: app repeatedly shows "登录状态失效，请重新登录" on every authenticated API call.
- Root cause: bootstrap only checked whether token exists, not whether token is still valid.
- Prevention:
  - during bootstrap profile sync, treat `401` as recoverable and auto re-login once
  - clear stale keychain token before re-login, then retry profile fetch
  - keep non-auth network failures as soft-fail so local flow state still works offline

- For onboarding/matching/decision changes:
  - check deterministic boundary is preserved
  - check API error semantics are intentional
  - update docs in `docs/` if behavior changed
- For demo changes:
  - update scripts + UI quick users + demo guide as one unit

## Fast verification list

- backend starts and responds
- onboarding endpoint returns expected status (success or explicit AI unavailable)
- matches endpoint returns ranked candidates
- confirm + heartbeat transitions still work
- docs references are not stale
