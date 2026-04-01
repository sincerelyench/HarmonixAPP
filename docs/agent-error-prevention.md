# Agent Error Prevention Playbook

Purpose: record recurring mistakes and mandatory prevention steps so future agent runs avoid repeat failures.

## Mandatory pre-read rule

Before any code edit, agent must read in order:

1. `docs/agent-error-prevention.md` (this file)
2. `docs/system-context-l1.md`
3. `docs/system-context-l2.md`

If a task conflicts with these docs, update docs first or document exception in PR/commit notes.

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

### 5) Mistake: LLM endpoint/model mismatch causes 404/401

- Symptom: onboarding fails with `404 Resource not found` or `401 invalid api key`, UI shows AI unavailable.
- Root cause: endpoint not using Qwen-compatible OpenAI path, wrong model id, or wrong API key.
- Prevention:
  - use Qwen OpenAI-compatible endpoint via `LLM_ENDPOINT` (e.g. DashScope compatible-mode `/v1`)
  - always set `LLM_MODEL` to a valid Qwen model name (e.g. `qwen-plus`)
  - ensure `LLM_API_KEY` and embedding key are from the same provider account scope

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
