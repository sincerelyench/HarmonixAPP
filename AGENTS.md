# AGENTS.md

This file defines mandatory operating rules for coding agents in this repository.

## ⚠️ CURRENT FOCUS: iOS + Miniprogram (parallel)

**Active clients = native iOS + WeChat miniprogram, in parallel. Shared backend. Do not ignore `miniprogram/` by default.**

- Default work spans both client tracks plus supporting backend/docs
- Scope to the track(s) named in the task; if unclear whether iOS, miniprogram, or both — ask once, then proceed
- User intent (explicit): 小程序同步进行 — dual-track, not deferred/legacy miniprogram

## 0) Mandatory Read Order

Before any code change, read in this exact order:

1. `docs/agent-error-prevention.md`
2. `docs/system-context-l1.md`
3. `docs/system-context-l2.md`
4. `docs/onboarding-demo.md` (when task involves onboarding/demo)

If instructions conflict, update docs first or explicitly document the exception in your final response.

## 1) Product and Architecture Guardrails

- Keep deterministic boundary intact:
  - LLM can do trait extraction, explanation, and chat suggestion.
  - LLM must not do match scoring/ranking/state transitions.
- Preserve core flow semantics:
  - `pending -> mutual -> heartbeat -> closed`
- Do not silently add fake/demo fallbacks for critical product behavior.

## 2) Demo Consistency Rules

- Canonical quick demo users in UI: `101~105`.
- If demo users change, update as one unit:
  - `frontend/src/App.tsx`
  - `backend/scripts/seed_demo.py`
  - `backend/scripts/demo_three_users_flow.py`
  - `docs/onboarding-demo.md`

## 3) Change Hygiene

- Prefer small, focused edits.
- Keep API error semantics explicit and UI-friendly.
- When behavior changes, update docs under `docs/` in the same task.
- Never claim verification you did not run.

## 4) Fast Verification Checklist

**Run before claiming verification:** `make verify` (or `bash scripts/verify_smoke.sh`)

Covers shared-backend smoke (`@pytest.mark.smoke`): auth/JWT, onboard session + explicit AI unavailable, ranked matches, `pending → mutual → heartbeat`, scoring boundary, verify ownership, listening_record voice contract, demo users `101~105`. Details: `docs/verification.md`.

Manual checklist (still required for product claims):

- onboarding endpoint works (or returns explicit AI unavailable error)
- matches endpoint returns ranked data
- confirm + heartbeat transitions still work
- quick user switch and demo docs are consistent
- dual-track spot-check when touching clients (iOS + miniprogram appendix in `docs/verification.md`)
