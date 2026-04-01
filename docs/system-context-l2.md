# Harmonix System Context L2 (Engineering Details)

Purpose: compact but actionable architecture and implementation notes for agents.

## 1. End-to-end flow

1) Onboarding:
- `POST /api/v1/user/onboard`
- Input: `user_id`, chat history
- Service: `user_modeling.run_onboarding`
- Writes: `users.onboarding_stage=active`, `user_traits`, `user_embeddings`

2) Matching:
- `GET /api/v1/match/{user_id}`
- Service: `match_engine.get_matches`
- Steps: load traits -> recall candidates (ANN or fallback) -> deterministic scoring -> upsert matches -> cache

3) Mutual + heartbeat:
- `POST /api/v1/match/{match_id}/confirm`
- `GET /api/v1/decision/{match_id}` for eligibility checks
- `POST /api/v1/decision/{match_id}/heartbeat` from both users

## 2. Data model essentials

- `users`: profile + `onboarding_stage` + `nickname`
- `user_traits`: key/value text+numeric traits
- `user_embeddings`: pgvector embedding row per user
- `matches`: canonical pair (`user_low`, `user_high`), score, status, breakdown, `interest_priority` (INT), `wait_deadline` (TIMESTAMPTZ)
- `conversations`: per-match chat history

## 3. Deterministic matching contract

- Score factors and weights are fixed in scoring logic
- Response must include `score_breakdown`
- LLM may format explanation text, but must not alter scoring outcome

## 4. Decision engine contract

- Eligibility checks include:
  - `score > 0.80`
  - both users in active/confirmed stages
  - status allows heartbeat (`mutual` -> `heartbeat`)
- Transition must be race-safe and idempotent

## 5. Onboarding and AI behavior

- Onboarding trait extraction is expected to be real AI analysis
- If AI call fails, API returns explicit service-unavailable error
- Frontend should surface retry-friendly copy
- Full P0 UI flow (counsellor-paced):
  1. `Discover` tab → "继续对话 →" button → `Welcome` page (first-login gate)
  2. `ConsentModal` — tiered privacy consent; must be confirmed before proceeding
  3. Welcome form: nickname (saved to `users.nickname`), age, gender — three exit paths:
     - "✨ 开始讲我的故事" → `Onboarding`
     - "先看看有谁合拍" → `Matches`
     - "先跳过，稍后再说" → `Discover`
  4. `Onboarding` (counsellor-paced, open-ended):
     - No fixed step count; nudge chips (max 2) appear after each user message
     - "跳过" always available
     - Extract button appears after ≥ 2 user messages
     - On successful extraction → `OnboardingReview`
  5. `OnboardingReview` — 4 panels: 优势 / 需要留意 / 理想画像 / 关系优先级
     - Each tag is editable/deletable
     - "确认并查看合拍对象 →" → `Matches`

## 6. Frontend behavior notes

- Current user is switched from header quick buttons
- Quick users are demo personas (`101~105`)
- Page data uses React Query and re-fetch/invalidation patterns
- 合拍 page has dual sub-tabs: "合拍候选" and "收到的心动"
  - "收到的心动" is backed by `GET /api/v1/match/{user_id}/received-interests`
- Profile page includes authenticity data management section (submitted vs pending items)
- Decision page shows `mutual` state banner when both sides confirmed interest

## 6.1 WeChat Mini Program parity notes

- Native mini program implementation lives under `miniprogram/` (TypeScript, custom tab bar).
- Core page parity exists for:
  - `Discover`, `Welcome`, `Onboarding`, `OnboardingReview`
  - `Matches` (with `收到的心动` sub-tab)
  - `Decision`, `Chat`, `Profile`, `Verify`
- Mini program tab mode is also mutually exclusive:
  - no heartbeat: `AI | 合拍 | 我的`
  - heartbeat active: `AI | 心动 | 我的`
- Onboarding in mini program uses the same live LLM flow as React frontend:
  - `GET /user/onboard-session` → `getOnboardSession()` in `miniprogram/api/user.ts`
  - `POST /user/onboard-chat` → `streamOnboardChat()` using `wx.request({ enableChunked: true, method: 'POST' })`
  - No static `OPENING_MESSAGE` or `NUDGE_POOL` — all responses are real LLM output
- General streaming suggestion in mini program uses `wx.request({ enableChunked: true })` via `miniprogram/api/client.ts` and `streamRequest`.
- Received interests remain endpoint-separated in mini program:
  - candidates: `GET /api/v1/match/`
  - received interests: `GET /api/v1/match/received-interests`

## 7. Scripts and demo operations

- Seed personas and initial matches: `make backend-seed`
- Smoke flow: `make backend-smoke`
- Five-user onboarding/match flow: `python backend/scripts/demo_three_users_flow.py`

## 7.1 Running backend tests

Run all backend tests (no docker/DB required):

```bash
make backend-test
# or directly:
PYTHONPATH=backend .venv/bin/pytest backend/tests
```

The `.venv` is at the repo root (created by `make backend-install`). Tests do **not** need any running service — they import the app module directly via `PYTHONPATH=backend`.

### Test file: `backend/tests/test_scoring.py`

Covers the deterministic scoring algorithm in `backend/app/utils/scoring.py`. No DB, no Redis, no LLM needed.

| Group | Count | What is verified |
|-------|-------|-----------------|
| A. Basics | 2 | score in [0,1]; compute_score(A,B) == compute_score(B,A) |
| B. Edge cases | 8 | empty traits, unknown attachment fallback, None values, missing single trait, extreme numerics |
| C. Exact values | 37 | all 16 attachment matrix cells; key style-compatibility entries; weights sum to 1.0; weighted sum == score |
| D. Monotonicity | 14 | ceteris-paribus: changing one dimension in the expected direction must move score accordingly |
| E. Large-scale random | 2500 | 500 pairs (seed=42) × 5 assertions: bounds, breakdown bounds, weighted sum, symmetry, key completeness |

**Total: 2563 tests, ~2.5 s on a laptop.**

## 8. Safe change checklist (agent)

- Verify API response schema compatibility before UI changes
- Preserve deterministic scoring and state machine behavior
- Avoid adding hidden fallbacks to critical product paths
- Keep logs informative but avoid raw sensitive chat dumps

## 10. P0 additions summary (Week 1)

- `users.nickname TEXT` — display name collected on Welcome page (first login)
- `Welcome` page — first-login gate before any onboarding; hosts `ConsentModal` + profile form
- `ConsentModal` — tiered privacy consent (session-only persistence in demo mode)
- `Onboarding` — refactored to counsellor-paced open dialogue (no fixed 5-step script)
- `OnboardingReview` — post-extraction confirmation card with editable/deletable trait tags
- 3-tab navigation (mutually exclusive):
  - No heartbeat: `AI | 合拍 | 我的`
  - Active heartbeat: `AI | 心动 | 我的`

## 9. P1 additions summary (Week 2)

- `matches.interest_priority INT` — user-set priority ordering; NULL = unset
- `matches.wait_deadline TIMESTAMPTZ` — deadline for other party to respond; NULL = no deadline
- `GET /api/v1/match/{user_id}/received-interests` — returns matches where the other party confirmed interest in the current user; response schema `ReceivedInterestsResponse`
- Frontend route `/received` registered; `ReceivedInterestsPage` embeddable via `embedded` prop
