# AGENTS.md

This file defines mandatory operating rules for coding agents in this repository.

## ⚠️ CURRENT FOCUS: WeChat Mini Program ONLY

**All active development is in `miniprogram/`. Do NOT touch `frontend/` unless explicitly requested.**

- `frontend/` is frozen — ignore it entirely for all tasks
- Every fix, feature, and review must target `miniprogram/` source files
- If a task description mentions both frontend and mini program, clarify with the user before touching `frontend/`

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

- onboarding endpoint works (or returns explicit AI unavailable error)
- matches endpoint returns ranked data
- confirm + heartbeat transitions still work
- quick user switch and demo docs are consistent
