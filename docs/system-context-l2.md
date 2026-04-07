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

## 13. P4 additions summary — Intelligent Memory System

### Overview

A persistent episodic memory layer that closes the data flywheel: feedback written during matching is remembered, chat insights survive across sessions, and stale information is surfaced with freshness warnings.

**LLM boundary** (strictly enforced):
- ✅ LLM extracts memories from chat text (preference / feedback / context / reference)
- ✅ LLM receives freshness-prefixed memories for personalised responses
- ✅ LLM generates compressed history summaries (context compression)
- ❌ LLM must not make match scoring or state-transition decisions

### New table: `user_memories`

```sql
user_memories (
  id                BIGSERIAL PK,
  user_id           BIGINT FK→users,
  match_id          BIGINT FK→matches  NULL=user-scoped,
  layer             VARCHAR(32)   -- user | relationship | private
  memory_type       VARCHAR(32)   -- preference | feedback | context | reference
  name              VARCHAR(200),
  description       VARCHAR(500), -- one-line retrieval hook with searchable keywords
  content           TEXT,
  source            VARCHAR(64),  -- chat_extraction | match_feedback | …
  confidence        FLOAT,
  created_at / updated_at  TIMESTAMPTZ NOT NULL,
  last_validated_at TIMESTAMPTZ  NULL,
  expires_at        TIMESTAMPTZ  NULL,  -- context→90d, reference→180d, pref/feedback never
  is_deleted        INT NOT NULL DEFAULT 0  -- soft-delete
)
```

### New column: `user_traits.last_validated_at TIMESTAMPTZ`

Set by `user_modeling._replace_traits()` on every extraction run.  NULL = never re-validated.

**Freshness injection (LLM-only; scoring is unaffected):**
- Traits < 7 days old: no warning
- 7–29 days: `[⚠️ N周前更新，可能已变化]`
- ≥ 30 days: `[⚠️ N月前更新，可能已过时]`
- NULL age: `[⚠️ 从未更新，可能已过时]`

`build_trait_freshness_block(traits)` in `memory_service.py` generates the `<system-reminder>` block.  Injected into companion system prompt alongside memory context.  `UserTraitItem.last_validated_at` carries the timestamp from `_load_traits` / `_load_traits_batch`.

### New endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET`    | `/api/v1/memory/{user_id}` | List active memories; optional `?layer=` / `?memory_type=` filters; own records only |
| `DELETE` | `/api/v1/memory/{user_id}/{memory_id}` | Soft-delete one memory (data rights); own records only |

### New service: `memory_service.py`

`backend/app/services/memory_service.py`

| Function | Purpose |
|----------|---------|
| `write_memory(...)` | Validate (confidence ≥ 0.5), redact PII, persist, rebuild Redis index |
| `get_relevant_memories(user_id, db, limit, match_id)` | Recency + confidence retrieval; includes relationship-scoped when match_id set |
| `build_memory_context(memories)` | Builds `<system-reminder>` block with freshness prefixes for LLM injection |
| `build_trait_freshness_block(traits)` | Builds `<system-reminder>` block warning LLM about stale traits |
| `extract_memories_from_chat(..., match_id)` | Throttled async LLM extraction: Pass 1 = user-scoped; Pass 2 = relationship memories (shared topics + conflicts) when match_id provided |
| `_extract_relationship_memories(...)` | Extracts shared topics and conflict signals into MEMORY_LAYER_RELATIONSHIP records |
| `write_match_feedback_memory(...)` | Converts match feedback tags + text → relationship-scoped FEEDBACK memory |
| `rebuild_memory_index / get_memory_index` | Redis index: ≤150 entries / 20 KB, TTL 1 day, rebuilt on every write |

### Companion chat integration

`companion_service.stream_chat_turn()` now accepts `db: AsyncSession | None` and `match_id: int | None`:

1. **Before LLM call**: `get_relevant_memories(match_id=match_id)` → `build_memory_context()` + `build_trait_freshness_block()` → both appended to system prompt (2 s timeout guard; degrades gracefully on timeout/error).
2. **After streaming completes**: two fire-and-forget background tasks:
   - `_bg_extract()`: `extract_memories_from_chat(..., match_id=match_id)` — user-scoped + relationship memory extraction
   - `_bg_compress()`: `_compress_history()` — triggered only when `_should_compress(history)` is True

### Context compression

When `session.history` contains > `_COMPRESS_THRESHOLD` (40) real turns:
- Early messages (all except last `_COMPRESS_KEEP_RECENT`=20) are folded into an LLM-generated Chinese summary
- Summary is stored as `{"role": "system", "content": "[compressed_summary]\n..."}` at the front of history
- Cascade compaction: prior summary is merged into the new summary on re-compression
- LLM failure during compression is swallowed; history is left unchanged
- All compression is async (never blocks SSE)

### Match feedback loop

`match_engine.save_feedback()` calls `write_match_feedback_memory()` after persisting feedback to the `matches` table.  Future matching and coaching can read this relationship-scoped memory.

### Companion API change

`POST /api/v1/companion/chat` request body now accepts optional `match_id: int | None`.  When provided:
- Relationship-scoped memories for that match pair are injected into context
- Shared topics and conflict signals extracted from the conversation are written as `MEMORY_LAYER_RELATIONSHIP` records

### Redis keys added

| Key | Content | TTL |
|-----|---------|-----|
| `memory_index:{user_id}` | Newline-separated index of active memories | 1 day (rebuilt on write) |
| `memory_extract_state:{user_id}` | `{last_msg_count, last_run_at}` throttle state | 7 days |
