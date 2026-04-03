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
- Full P0 UI flow (counsellor-paced) **as of P3**:
  1. App launch → `IntroGate` checks `localStorage["harmonix_intro_seen"]`
     - Not set → redirect to `/intro` (forced, no skip)
     - Set → `DiscoverPage` renders normally
  2. `/intro` — 4-step Intro (no skip buttons on any step):
     - Steps 1–3: product philosophy slides (婚恋痛点, 预期管理, 承诺陪伴)
     - Step 4: nickname / age / gender form (昵称 required to enable CTA)
     - "开始我的故事 →" → `ConsentModal` (tiered privacy consent)
     - After consent confirm → writes `harmonix_intro_seen=1` to `localStorage` → navigates to `/onboarding`
  3. `Onboarding` (counsellor-paced, open-ended):
     - No fixed step count; nudge chips (max 2) appear after each user message
     - "跳过" always available → back to Discover
     - Extract button appears after covered_topics ≥ 4 OR message_count ≥ 8
     - On successful extraction → `OnboardingReview`
  4. `OnboardingReview` — 4 panels: 优势 / 需要留意 / 理想画像 / 关系优先级
     - Each tag is editable/deletable
     - "确认并查看合拍对象 →" → `Matches`

- **Welcome page is deleted** (was used before P3). `/welcome` route now redirects to `/intro`.

## 6. Frontend behavior notes

- Current user is switched from header quick buttons
- Quick users are demo personas (`101~105`)
- Page data uses React Query and re-fetch/invalidation patterns
- 合拍 page has dual sub-tabs: "合拍候选" and "收到的心动"
  - "收到的心动" is backed by `GET /api/v1/match/{user_id}/received-interests`
- Profile page includes authenticity data management section (submitted vs pending items)
- Decision page shows `mutual` state banner when both sides confirmed interest

### Discover tab (AI tab) — as of P3

The Discover page (`frontend/src/pages/Discover.tsx`) was fully rewritten in P3:

1. **Gradient hero greeting** — personalised welcome banner
2. **Fake input bar** — tapping opens the fullscreen companion chat overlay (does NOT navigate away)
3. **Topic cards** — 3 cards fetched from `GET /ai/discover-topics`; each card has an icon, title, and description; tapping a card opens chat overlay with the topic pre-filled
4. **Fullscreen chat overlay** — `position: absolute; z-index: 30`; streams via `POST /companion/chat` SSE; can be dismissed
5. **Session history panel** — right-slide panel listing all companion sessions; "开始新对话" button when history list is non-empty
6. **Two quick-jump buttons** — 建立AI档案 → `/onboarding`; 查看合拍对象 → `/matches`

The old P2 layout (婚恋进度卡 / 今日一题 / AI陪伴入口 / 情绪疏导卡) is **replaced** by the P3 design above.

## 6.1 WeChat Mini Program parity notes

- Native mini program implementation lives under `miniprogram/` (TypeScript, custom tab bar).
- Core page parity exists for:
  - `Discover`, `Onboarding`, `OnboardingReview`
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

### P3 parity gap (mini program NOT updated)

All four P3 features have been ported to `miniprogram/`. Parity is now complete.

| Feature | React status | Mini program status |
|---------|-------------|---------------------|
| 4-step Intro page (`/intro`) | ✅ done | ✅ ported — `miniprogram/pages/intro/` full rewrite |
| `IntroGate` (storage check at app launch) | ✅ done | ✅ ported — `discover.ts` `_checkOnboardingGate()` |
| New Discover page (companion overlay, topic cards) | ✅ done | ✅ ported — `miniprogram/pages/discover/` full rewrite |
| Companion API (`POST /companion/chat`, sessions) | ✅ done | ✅ ported — `miniprogram/api/companion.ts` |

Mini program streaming uses `wx.request({ enableChunked: true })` via `miniprogram/api/client.ts` `streamRequest` (no `EventSource`).
Cancel is via `requestTask.abort()` (not `AbortController`); `_streamAbortId` counter guards stale callbacks.
`pages/welcome/` directory deleted; `app.json` entry removed. The `/intro` page is the new entry point after `IntroGate`.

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

## 12. P3 additions summary (Week 4)

### Product philosophy embedded in P3

AI solves three marriage-market problems:
1. Poor self-knowledge — Intro + Onboarding surfaces who you actually are
2. Imprecise matching — deterministic scoring on extracted traits
3. Needing help when the right person appears — companion chat accompanies the whole journey

AI does not promise finding a partner; it genuinely works toward the user's relationship outcomes, reduces anxiety, and helps improve attractiveness over time.

### New flow: Intro replaces Welcome

- `Welcome.tsx` deleted; `/welcome` route now `<Navigate to="/intro" replace />`
- `Intro.tsx` — 4-step page, no skip button on any step:
  - Steps 1–3: philosophy slides (婚恋痛点 / 预期管理 / 承诺陪伴)
  - Step 4: profile form — nickname (required), age + gender (optional)
  - "开始我的故事 →" → fires `ConsentModal` → on confirm: writes `localStorage["harmonix_intro_seen"] = "1"` → navigates to `/onboarding`
- `INTRO_STORAGE_KEY = "harmonix_intro_seen"` exported from `Intro.tsx`; imported by `App.tsx`
- `IntroGate` component in `App.tsx` wraps the `/` route: absent key → `/intro`; present → `DiscoverPage`

### New Discover page (full rewrite)

Old P2 layout (婚恋进度卡 / 今日一题 / AI陪伴入口 / 情绪疏导卡) replaced. See Section 6 for full description.

### New backend endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET`  | `/api/v1/ai/discover-topics` | Returns 3 sampled topics from 16-topic static pool; non-deterministic |
| `POST` | `/api/v1/companion/chat` | SSE stream for companion chat; body: `{ user_id, message, session_id? }` |
| `GET`  | `/api/v1/companion/sessions` | List companion sessions for a user; query: `?user_id=` |
| `GET`  | `/api/v1/companion/sessions/{session_id}` | Get full message history for one session |

### New service: companion_service.py

`backend/app/services/companion_service.py` (new file). Architecture:

- Redis TTL: **30 days** per session
- Session index key: `companion_index:{user_id}` (list of session UUIDs, max 50)
- Session data key: `companion_session:{session_id}` (messages, max 200 per session)
- Sessions keyed by **UUID `session_id`**, NOT `user_id` — one user can have many sessions
- Opening message only for brand-new sessions; resuming old sessions: AI waits for user
- SSE protocol identical to `onboard_chat_service.py`: `delta` / `meta` / `done` / `error` events
- **Isolation**: companion service and onboarding service are fully independent — different Redis keys, different system prompts, different session management. Never share session state between them.

### Discover topics: _sample_topics() upgrade path

`backend/app/api/ai.py` `_sample_topics()` function:
- Current: random sampling guaranteeing 1 progress + 1 emotional/daily + 1 coach/daily
- Preserved upgrade path: `_sample_topics(user_traits=None, click_history=None)` — both params are `None` today
- Upgrade steps (future): (a) filter by onboarding stage, (b) score topics against user_traits, (c) down-rank topics in click_history

### Open TODOs (planted in code)

| File | Location | TODO |
|------|----------|------|
| `frontend/src/pages/Intro.tsx` | ~line 113 | Sync `harmonix_intro_seen` flag to backend `User.onboarding_stage` field — localStorage is ephemeral in WeChat Mini Program. Should `PATCH /user/profile` to set `onboarding_stage="intro_seen"` on Intro completion. |
| `backend/app/api/ai.py` | `_sample_topics()` | Upgrade path: replace random sampling with LLM-ranked personalised selection when `user_traits` and `click_history` are available. |
| `frontend/src/pages/Intro.tsx` | `handleConsentConfirm` | Persist consent choices to backend profile — `ConsentChoices.photo` and `ConsentChoices.avatar` are currently discarded after modal confirm. |
| `miniprogram/pages/onboarding-review/onboarding-review.ts` | `onConfirm` | Trait edits on OnboardingReview are display-only — there is no `PATCH /user/traits` endpoint. Backend would need a new trait-patch endpoint to persist changes. |
| `miniprogram/pages/profile/profile.ts` | `onGoalTap` | Relationship goal selection is not persisted — there is no `relationship_goal` field on the `users` backend schema yet. |

## 11. P2 additions summary (Week 3)

### New pages / routes

- `/intro` (React) + `pages/intro/` (mini program) — philosophy welcome page shown before onboarding entry; NOT in tabBar
- Updated Onboarding flow:
  - Guidance banner in AI chat: "AI 会根据你的回答，智能理解你的性格与期望…"
  - Nudge chips (max 2) computed from `covered_topics` gap; tapping auto-sends the chip text
  - Voice input: mini program uses real `wx.getRecorderManager()` + transcription via `POST /api/v1/ai/speech-to-text`; React shows placeholder toast

### New backend endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/v1/ai/speech-to-text` | Whisper ASR; returns `{ text: str }`; 503 if `asr_api_key` not configured |
| `GET`  | `/api/v1/ai/daily-question` | Redis-cached daily question per user+date; TTL until midnight UTC |
| `POST` | `/api/v1/ai/daily-question/answer` | Submit answer; returns LLM-generated reflection; cached until midnight UTC |
| `POST` | `/api/v1/match/{match_id}/feedback` | Save match feedback (tags + free text) to `matches` table |

### New data model fields (matches table)

- `matches.feedback_text TEXT` — nullable free-text feedback from user
- `matches.feedback_tags TEXT[]` — nullable preset tag selections

### Discover tab (AI tab) new sections

1. **婚恋进度卡** — 4-step visual relationship journey card
2. **今日一题** — daily question fetched from backend; user submits answer; LLM reflection displayed
3. **AI陪伴入口** — entry card to AI chat
4. **情绪疏导卡** — 4 preset emotion chips; tapping prefills AI chat message (stored via `sessionStorage` key `harmonix_prefill_msg` in React, `wx.setStorageSync` in mini program)

### 合拍 tab improvements

- AI context banner added above candidates list (React + mini program)
- **Match feedback**: each match card has a feedback button → bottom sheet with 8 preset tags + free text textarea → `POST /api/v1/match/{match_id}/feedback`

### 心动 tab improvements

- Matchmaker intro card at top: "💑 AI 会陪着你们走 · 每对合适的人都需要时间了解，不要轻易放弃"
- Disabled heartbeat button text softened: "继续深入了解，心动条件尚未满足"
- AI chat entry at bottom: "🤝 相处遇到困惑？和 AI 聊聊 →" → navigates to AI tab (`/` in React, `wx.switchTab` to `pages/discover/discover` in mini program)
