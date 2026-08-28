# iOS Revamp Regression Checklist

Single source for verifying the native iOS app end-to-end after the iOS revamp
(Phases A, B1, C2, D2, E1). Run this whenever you touch onboarding, matching,
decision, heartbeat, the AI Tab, or root routing.

Scope: native iOS app + supporting backend. Ignore `miniprogram/` unless explicitly requested.

## 0) Build & automated tests (must pass before manual QA)

- Backend: `cd backend && .venv/bin/python -m pytest -q -p no:cacheprovider` → all green (2654+).
- iOS unit tests: `cd ios/harmonix && xcodebuild test -scheme harmonixTests -destination 'platform=iOS Simulator,id=<booted-sim-id>'` → all green (42+).
- iOS app build: `xcodebuild build -scheme harmonix -destination 'platform=iOS Simulator,id=<booted-sim-id>'` → BUILD SUCCEEDED.
- Lint changed backend files: `.venv/bin/python -m ruff check <files>` → no new findings.

## 1) Primary flow: Intro → Onboarding → Review → AI Tab

- [ ] Fresh launch (no token / cleared app) routes to Intro.
- [ ] Completing Intro (nickname + profile) advances to Onboarding.
- [ ] Onboarding extract produces traits → routes to Onboarding Review.
- [ ] Review "确认/保存" advances to the main tab shell.
- [ ] AI Tab first screen shows the **structured profile summary** (self / ideal / priorities chips),
      not just session counts. (C2)
- [ ] "最近认知更新" row appears when trait-refresh candidates exist; absent otherwise (no crash).
- [ ] "提升计划" / 吸引力和关系提升计划 entry from the AI Tab opens `ImprovementPlanView` with tasks after confirm, and the full prioritized growth plan. (C2)
- [ ] AI Tab has **no** header「通话」/ full-screen voice overlay entry; composer = 输入 + 麦 + 发送.
- [ ] Under composer, global **陪聊 | 倾听** (default 陪聊); both accept text + voice.
- [ ] 陪聊：voice take → ASR → immediate onboard/companion reply on the same page.
- [ ] 倾听：recording shows streaming user bubble（SAUC partials live, or「正在聆听…」on file-ASR fallback）;「我说完了」keeps session open and streams listening reflection.
- [ ] 「理想女友」mode still available and is not regressed by the composer voice work.

## 2) Matching → Received interests → Decision → Heartbeat

- [ ] Candidate cards render the extended profile: nickname, age/occupation/location/distance,
      verification badge, matched-preference chips (green), risk chips (red). (B1)
- [ ] "收到的心动" sub-tab calls `GET /match/received-interests` only and shows the same
      extended profile for the requester. (B1)
- [ ] Decision page for a non-member match returns 403 (server) — UI shows the error, not data. (A1)
- [ ] Decision copy reflects real capability (no "真实双边聊天尚未接入 iOS"). (A1)
- [ ] `mutual` banner appears when `decision.status == "mutual"`.
- [ ] Confirming heartbeat on both sides transitions to `heartbeat` and opens the heartbeat workspace.

## 3) Heartbeat real chat + AI toolbox

- [ ] Real bilateral messages send and load (`POST/GET /heartbeat/{id}/messages`).
- [ ] Blank / whitespace-only message is rejected with a 4xx error code (not stored). (A1)
- [ ] AI toolbox shows all 5 tools: 开场白 / 回复 / 冷场急救 / 约会建议 / 关系推进建议. (D2)
- [ ] Each tool fills the composer **draft only** — it never auto-sends. (D2)
- [ ] An unknown intent is rejected by the backend (422). (D2)
- [ ] Toolbox copy states the AI writes a draft and will not send on the user's behalf.

## 4) Root flow / state resilience (server stage = source of truth) (E1)

- [ ] Cold start: routing lands on the screen implied by server `onboarding_stage`.
- [ ] Corrupted local cache (e.g. local "onboarding done" while server stage = `init`) is
      reconciled on profile sync and does NOT strand the user on the wrong page.
- [ ] Missing nickname on the server resets the Intro gate.
- [ ] Clear history → onboarding re-opens, Intro stays completed.
- [ ] Re-login / stale token (401) auto-recovers once, then re-syncs flow state.

## 5) Deterministic boundary checks (must hold)

- [ ] LLM does NOT participate in match scoring, ranking, or status transitions.
- [ ] `matched_preferences` / `risk_flags` / `distance_label` are rule-derived (no LLM). (B1)
- [ ] Match status transitions remain `pending -> mutual -> heartbeat -> closed`.
- [ ] AI suggestions (heartbeat toolbox, explanations) are sidecar outputs only.

## 6) Notes

- Demo quick users remain `101~105` (see `docs/onboarding-demo.md`).
- Backend has no Alembic; schema changes live in `backend/app/db/schema.sql` with
  idempotent `DO $$ ... ADD COLUMN` guards (B1 added `occupation`, `avatar_url`,
  `verification_status` to `users`).

## 7) Related docs

- `docs/onboarding-demo.md`
- `docs/system-context-l1.md`
- `docs/system-context-l2.md`
- `docs/agent-error-prevention.md`
