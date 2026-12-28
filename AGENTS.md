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

## 2) No seeded demo personas (HX-19)

- Do **not** reintroduce quick-switch users `101~105`, ha2 `111@111`, or fake match fixtures.
- `backend/scripts/seed_demo.py` only **purges** leftover 101–115 rows (see `docs/purge-demo-users.md`).
- Onboarding / verification docs must not claim demo personas still exist.

## 3) Change Hygiene

- Prefer small, focused edits.
- Keep API error semantics explicit and UI-friendly.
- When behavior changes, update docs under `docs/` in the same task.
- Never claim verification you did not run.

## 4) Fast Verification Checklist

**Run before claiming verification:** `make verify` (or `bash scripts/verify_smoke.sh`)

Covers shared-backend smoke (`@pytest.mark.smoke`): auth/JWT, onboard session + explicit AI unavailable, ranked matches, `pending → mutual → heartbeat`, scoring boundary, verify ownership, listening_record voice contract, and asserts demo quick users are gone. Details: `docs/verification.md`.

**ha2 Next (`projects/`) changes:** run `bash projects/scripts/verify.sh` (all `projects/tests/*.test.ts` + `ts-check`); before deploy also run production `next build` + `tsup`; after deploy run read-only `bash projects/scripts/verify-deploy.sh` (never creates data). CI runs the `ha2-next` job. Workflow details: `.opencode/skills/harmonix-ha2-verify/SKILL.md`, `.opencode/skills/harmonix-ha2-deploy/SKILL.md`, `.opencode/skills/harmonix-error-to-check/SKILL.md`, and `docs/agent-autonomy-workflow.md`.

Manual checklist (still required for product claims):

- onboarding endpoint works (or returns explicit AI unavailable error)
- matches endpoint returns ranked data
- confirm + heartbeat transitions still work
- quick user switch and demo docs are consistent
- dual-track spot-check when touching clients (iOS + miniprogram appendix in `docs/verification.md`)
