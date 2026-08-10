# Harmonix System Context L2 (Engineering Details)

Purpose: compact but actionable architecture and implementation notes for agents.

## 1. End-to-end flow

1) Onboarding:
- `POST /api/v1/user/onboard`
- Input: `user_id`, chat history
- Service: `user_modeling.run_onboarding`
- Writes: `users.onboarding_stage=active`, `user_traits`, `user_embeddings`
- Structured archive:
  - `GET /api/v1/user/relationship-profile`
  - `PATCH /api/v1/user/relationship-profile`
  - Stores user-editable self profile, ideal partner profile, relationship priorities, and growth plan in `user_relationship_profiles`.

2) Matching:
- `GET /api/v1/match/{user_id}`
- Service: `match_engine.get_matches`
- Steps: load traits -> recall candidates (ANN or fallback) -> deterministic scoring -> upsert matches -> cache
- Preferences:
  - `GET /api/v1/match/preferences`
  - `PATCH /api/v1/match/preferences`
  - Stores age range, preferred locations, dealbreakers, and priority tags in `match_preferences`.
  - Current engine does not consume these yet; matching remains deterministic and trait-score based.

3) Mutual + heartbeat:
- `POST /api/v1/match/{match_id}/confirm`
- `GET /api/v1/decision/{match_id}` for eligibility checks
- `POST /api/v1/decision/{match_id}/heartbeat` from both users
- Real bilateral heartbeat chat:
  - `GET /api/v1/heartbeat/matches`
  - `GET /api/v1/heartbeat/{match_id}/messages`
  - `POST /api/v1/heartbeat/{match_id}/messages`
  - `POST /api/v1/heartbeat/{match_id}/ai-suggestions`
  - `heartbeat_messages` stores real user-user messages only; AI suggestions are sidecar text and are never auto-sent.

## 2. Data model essentials

- `users`: profile + `onboarding_stage` + `nickname`
- `user_traits`: key/value text+numeric traits
- `user_embeddings`: pgvector embedding row per user
- `matches`: canonical pair (`user_low`, `user_high`), score, status, breakdown, `interest_priority` (INT), `wait_deadline` (TIMESTAMPTZ)
- `conversations`: per-match chat history
- `user_relationship_profiles`: structured onboarding/profile archive for iOS review/profile pages
- `match_preferences`: user-editable matching constraints and priority tags
- `heartbeat_messages`: bilateral user-user heartbeat messages; do not store these in `ai_sessions` / `ai_turns`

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
- `/api/v1/ai/speech-to-text` is backed by Doubao Speech file ASR (HTTP), not realtime dialog bootstrap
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
      - 每轮话题检测在 2 秒软超时旁路中生成最多 2 条增量认知卡片；主 SSE 不等待分析，结果可能在下一轮 `meta` 或恢复接口出现
      - 认知卡片只用于展示，不参与 `can_extract`、匹配分或状态流转；失败不生成假卡片
      - iOS 文字对话展示 6 个真实 `covered_topics` 的覆盖进度，并显示“对话仅你与 AI 可见”隐私提示
       - "跳过" always available → back to Discover
       - iOS Debug-only skip: `#if DEBUG` 按钮在 header 右上角，点击后直接跳过 onboarding + review 进入主 Tab；仅用于本地 UI 调试，正式包不可见
       - iOS: 在“会话历史”里执行“清空全部历史”后，会同步清掉聊天历史、人格画像、embedding 和记忆，并清掉本地 onboarding 完成标记后重新进入 `Onboarding`，但不会重新显示 `Intro`
       - Extract button appears after covered_topics ≥ 4 OR message_count ≥ 8
       - On successful extraction → `OnboardingReview`
  4. `OnboardingReview` — 3 个叙事章节：我理解的你 / 你期待怎样的关系 / 接下来可以做什么
     - 底层仍分别保存 self profile、ideal partner、relationship priorities、growth plan 四组结构化数据
     - 用户可选择“基本准确”直接确认，或进入“我要修改”后编辑/删除标签
     - "确认并查看合拍对象 →" → `Matches`

- **Welcome page is deleted** (was used before P3). `/welcome` route now redirects to `/intro`.

## 5.1 AI conversation architecture (current vs target)

- Current implementation still has split chat history systems:
  - onboarding history in `onboard_chat_service`
  - companion history in `companion_service`
  - voice history in `voice_sessions` / `voice_turns`
- This split is transitional, not the target architecture.
- Accepted target architecture:
  - canonical AI history moves to `ai_sessions` + `ai_turns`
  - onboarding, companion, and listening-record stay as modes, not separate long-term chat ledgers
  - voice remains a realtime control plane layered on top of canonical conversation storage
- iOS target UX split:
  - one unified chat history surface
  - one live voice/subtitle surface
  - `VoiceChatView` should not be a second history page long-term
  - Voice orb 以低频 Aura 表达空闲、倾听、回应和错误状态；实时字幕页明确提示内容仅用户与 AI 可见
  - companion voice may start with an assistant opening line, but must never inject a fake user first turn such as `"你好"`
  - current iOS `RelationshipChatView` uses real bilateral heartbeat messages for the main thread
  - heartbeat AI suggestions are sidecar drafts only; do not present assistant-generated coaching replies as if they came from the real matched user

## 5.2 Service boundary during migration

- `onboard_chat_service` may continue to own onboarding-specific guidance and extraction heuristics during migration.
- `companion_service` may continue to own response generation and memory-aware prompt assembly during migration.
- `voice` control plane may continue to own realtime bootstrap/commit/finalize contracts during migration.
- None of those services should be treated as the permanent canonical history authority going forward.
- Future chat/history work should target the unified AI conversation architecture documented in `docs/ai-conversation-architecture.md`.
- canonical turn 支持稳定 `turn_id` 幂等：同内容重放直接返回，不同内容显式冲突。
- `backend/app/ai/` 只封装 provider 能力和 purpose 策略，不拥有 session/history。

## 5.3 Embedding 治理

- `build_profile_embedding_text()` 是 onboarding、trait refresh、批量重算的唯一画像序列化入口。
- `user_embeddings` 保存 `model_name`、`embedding_dim`、`content_hash`、`schema_version`。
- 缺失、维度/模型不一致或 ANN 异常时走 plain recall，并记录 `path/reason/latency_ms`。
- embedding 仅用于候选召回，不替代确定性 `compute_score`。
- 增量重算入口：`PYTHONPATH=backend python backend/scripts/rebuild_embeddings.py`。

## 6. Frontend behavior notes

- Current user is switched from header quick buttons
- Quick users are demo personas (`101~105`)
- Page data uses React Query and re-fetch/invalidation patterns
- 合拍 page has dual sub-tabs: "合拍候选" and "收到的心动"
  - "收到的心动" is backed by `GET /api/v1/match/{user_id}/received-interests`
- Profile page includes authenticity data management section (submitted vs pending items)
- Decision page shows `mutual` state banner when both sides confirmed interest

### iOS AI Tab — four switchable modes

Canonical AI surface: `UnifiedChatView` inside `MainTabShellView` (tab “专属AI”).

| Mode | Title | Content | Default when |
|------|-------|---------|--------------|
| `archive` | 完善档案 | Text via `POST /user/onboard-chat`; composer mic + 陪聊\|倾听（同页）；Onboarding 流程「进入语音」仍可开 `VoiceChatView` realtime | Archive incomplete |
| `companion` | 陪伴 | Text via `POST /companion/chat`; composer mic + 陪聊\|倾听（同页，无通话 overlay） | Archive complete |
| `plan` | 提升计划 (page: 吸引力和关系提升计划) | Embedded `ImprovementPlanView` + `/improvement/*` tasks after confirm | Manual switch only |
| `ideal_girlfriend` | 理想对象 (chip/page by gender: 女/男/对象) | Embedded `IdealGirlfriendView`: profile setup → `/ideal-girlfriend/*` chat; prompt uses viewer `users.gender` | Manual switch only |

**iOS AI Tab composer（对齐 ha2 mini）:**
- No header「通话」/ full-screen voice entry on `UnifiedChatView`.
- Composer = text + mic + send; below it global 陪聊 \| 倾听 (default 陪聊).
- 陪聊: text or one voice take → immediate `onboard-chat` / `companion/chat` reply on the same page.
- 倾听: voice accumulates into a streaming user bubble; 「我说完了」 (or text send) → `listening_record` `open` + `/voice/text-turn` reflection streamed into the same transcript.
- Live speech shows in the **conversation user bubble** (honest「正在聆听…」until file ASR final on AI Tab; WechatSI interim on ha2 mini).
- Doubao realtime handshake remains in `VoiceChatView` for Onboarding「进入语音」and related entry points — do not regress StartConnection sequence.

**AI 倾听模式（onboarding `VoiceChatView`）UX:**
- Continuous mic capture; composer mic button is hidden (also hidden in `listening_record`).
- 「我说完了」 ends the current user utterance (onboarding: Doubao `EndASR`; listening_record: SAUC buffer → `POST /voice/text-turn`) and keeps the session open so AI continues guiding; exit is only via the close control.
- After「我说完了」in **倾听记录** (`listening_record`), AI must summarize the utterance, acknowledge deepened understanding, and give empathetic feedback (no match scores).
- Client also holds assistant TTS while the user is mid-utterance (`VoiceModePolicy.waitsForUserToFinishBeforeAssistantSpeech` for onboarding + listening_record).

**Archive complete** (aligned with backend `companion_service.needs_archive_collection` inverse / `_ARCHIVE_COMPLETE_STAGES`):
`users.onboarding_stage ∈ {traits_extracted, active, completed, confirmed}`.
iOS gate: `store.hasCompletedOnboarding` (server-reconciled via `RootRouting` / `AITabRouting`).

Default mode helper: `AITabRouting.defaultMode(archiveComplete:)`. User can switch among the four anytime; explicit 陪伴 uses companion behavior even if archive is still incomplete (backend may soft-steer facets until stage completes).

### Discover / AI Tab — client parity (ha / ha2 / miniprogram)

Canonical AI surface matches iOS `UnifiedChatView` mode switcher:

| Mode | Label | ha (`frontend/`) | ha2 (`projects/`) | miniprogram |
|------|-------|------------------|-------------------|-------------|
| archive | 完善档案 | `POST /user/onboard-chat` + voice `onboarding` | local LLM + archive system prompt | same Harmonix APIs as ha |
| companion | 陪伴 | `POST /companion/chat` + voice companion / listening_record | local LLM companion prompt + VoiceInput | same Harmonix APIs as ha |
| plan | 提升计划 | `GET/POST /improvement/*` + tasks (`PATCH /improvement/tasks/{id}`) | local LLM coach + local task checklist after confirm | same Harmonix APIs as ha |
| ideal_girlfriend | 理想对象* | `GET/PUT /ideal-girlfriend/profile`, `POST /photo`, SSE `/chat` | localStorage persona + local LLM prompt (gender-aware) | same Harmonix APIs as ha |

\* Chip/page/prompt: `users.gender` male→理想女友 / female→理想男友 / else→理想对象. Mode key stays `ideal_girlfriend`.

**Improvement tasks:** After `POST /improvement/confirm`, backend LLM drafts `tasks[]` (title/detail); clients show progress and toggle status via deterministic `PATCH /improvement/tasks/{task_id}` (status/feedback). LLM must not invent completion or touch match state.

**Ideal partner (mode `ideal_girlfriend`):** Profile stored in `user_ideal_girlfriend_profiles` (not matching `ideal_partner_profile` tags). Photos at `{user_id}/ideal_girlfriend/…` via public upload helper. Chat mirrors `ai_sessions.mode=ideal_girlfriend`. Backend `ideal_girlfriend_service` reads `users.gender` for system prompt / session title; clients mirror the same gender→copy mapping for chips and page titles.

**Voice gap (honest):** Onboarding / dedicated `VoiceChatView` on iOS still uses Doubao realtime WS. iOS AI Tab inline mic, web, and mini program use control-plane / chat paths: file ASR (or WechatSI) + companion/onboard chat or `/voice/text-turn` SSE. 「我说完了」 must keep the session open (not dismiss). Full realtime Duplex is not available in WeChat mini program.

**AI Tab voice UX (iOS + ha2 mini):** No header「通话」/ full-screen overlay as the AI Tab entry. Composer = text + mic + send; global 陪聊|倾听 under the composer (default 陪聊). Both modes accept text + voice. Progressive speech text streams into the **chat user bubble** (ha2: WechatSI chunks + caption; iOS AI Tab:「正在聆听…」then ASR final into the bubble). ha web may still expose a legacy「通话」entry until aligned. Onboarding flow's own「进入语音」may still open onboarding realtime voice on iOS.

**Listening live caption + coverage tip (all ports):**
- Listening / onboarding voice: show live user speech while speaking (iOS Doubao/SAUC partial ASR in `VoiceChatView`; iOS AI Tab / web: honest placeholder until ASR final or Web Speech interim; WeChat mini program uses WechatSI interim when authorized, otherwise「正在聆听…」— no fake transcripts).
- Explicit「我说完了」control is required in listening mode; stop/mic alone is not enough product copy.
- On「我说完了」in `listening_record`: backend `text-turn` streams a reflection reply (summarize + deepened understanding + feedback) via `companion_service.stream_listening_reflection`; also tracks shared `covered_topics`.
- Archive / companion / listening: do **not** show a permanent six-dimension checklist during chat. Only when a `covered_topics` facet newly increases, show a transient tip/popup「对你的「某方面」了解增加了」(~2.6s). Welcome can still explain what we collect.
- Companion AI: always AI-led. Archive incomplete → **婚恋-only** focus (关系期待、择偶、情感、矛盾处理、家庭规划) + proactive facet collection (shared covered_topics); no unrelated life chitchat. Archive complete → free-form but prefer emotional progress / pain points / 心理按摩. Listening (`listening_record`) uses the same incomplete/complete gate for reflection prompts. LLM must not score/rank/transition matches.


**Canonical TTS speaker (timbre):** Doubao `zh_female_vv_jupiter_bigtts` (iOS `VoiceToneOption.default` / “vv”). Single source of truth: backend `Settings.doubao_realtime_tts_speaker` (`DOUBAO_REALTIME_TTS_SPEAKER` / `DOUBAO_TTS_SPEAKER`) → `/voice/session/bootstrap` `start_engine_payload.tts.speaker`. ha2 `/api/tts` uses the same default. ha / root miniprogram currently have no Doubao TTS playback (ASR + text only); ha2 miniprogram has not wired `/tts` yet — when they do, inherit this speaker.

ha AI Tab lives in `frontend/src/pages/Discover.tsx` (RouteGate allows incomplete archive on `/`). ha2 AI Tab is `projects/src/app/ai/page.tsx`. Mini program AI Tab is `miniprogram/pages/discover/`.

Legacy P3 Discover-only companion overlay is replaced by the four-mode surface above.

### ha2 mini program (`projects/miniprogram/`)

- Separate package from root `miniprogram/`; open `projects/` in 微信开发者工具 (`miniprogramRoot: miniprogram/`).
- Calls **ha2 Next APIs** at `https://yqchen.blog/ha2/api` (override `ha2_api_base`); not Harmonix FastAPI.
- Auth: email/login password → `token` in JSON + `Authorization: Bearer` / `X-Ha2-Session` (web keeps httpOnly cookie).
- Tabs (mutually exclusive, like iOS): 专属AI | 合拍 **or** 心动 | 我的 — middle label flips when crush `status === 'mutual'`. Details: `docs/ha2-miniprogram.md`.
- Onboarding summary: structured cards (not JSON dump); confirm via `/onboarding/save` + `POST /profile`.
- Host deploy: systemd ha2 must use `127.0.0.1` for DB/Redis (not docker DNS `postgres`).

## 6.1 WeChat Mini Program parity notes

- User may explicitly request mini program work (overrides default “ignore miniprogram”).
- Native Harmonix mini program lives under `miniprogram/` (TypeScript, custom tab bar). ha2 port: `projects/miniprogram/`.
- AI Tab three modes + 倾听/陪聊 voice overlays are on `pages/discover/` (see `docs/miniprogram-ai-tab.md`).
- API base: `https://yqchen.blog/ha/api/v1` (`miniprogram/config.ts`); local override via `wx.setStorageSync('harmonix_api_base', 'http://127.0.0.1:8000/ha/api/v1')`.
- Open `miniprogram/` (root Harmonix) or `projects/` (ha2) in DevTools; public `appid` is `touristappid`, real AppID goes in `project.private.config.json` (do not use invalid `__LOCAL_WECHAT_APPID__`).
- ha2 `app.json` includes `plugins.WechatSI` after MP authorization; open with real AppID in `project.private.config.json`. Do **not** declare the plugin on unauthorized / tourist AppIDs — DevTools will refuse to start.
- Mini program tab mode is mutually exclusive (custom tab bar, 3 visible entries):
  - no heartbeat: `专属AI | 合拍 | 我的` → middle opens `pages/matches`
  - heartbeat active (`match.status === 'heartbeat'`): `专属AI | 心动 | 我的` → middle opens `pages/chat`
  - Both pages remain in `app.json` `tabBar.list` so `wx.switchTab` works; UI only renders the active middle tab.
- Streaming uses `wx.request({ enableChunked: true })`; cancel via `requestTask.abort()` + abort-id guards.
- Voice recording: prefer WechatSI live recognition (interim caption) when plugin available; else `wx.getRecorderManager` → `POST /ai/speech-to-text` → `/voice/text-turn`.

### AI Tab parity matrix

| Feature | iOS | ha | ha2 | miniprogram |
|---------|-----|----|-----|-------------|
| 三模式切换 | ✅ | ✅ | ✅ | ✅ |
| 默认模式按档案完整度 | ✅ | ✅ | ✅ | ✅ |
| 完善档案 onboard-chat | ✅ | ✅ | local LLM | ✅ |
| 陪伴 companion chat | ✅ | ✅ | local LLM | ✅ |
| 提升计划 coach API | profile view | ✅ improvement API | local LLM confirm | ✅ improvement API |
| 倾听/陪聊 realtime Doubao | ✅ | text-turn approx | VoiceInput approx | text-turn approx |

ha2 小程序包：`projects/miniprogram/`（调 ha2 `/ha2/api`，三模式 + RecorderManager ASR；见 `docs/ha2-miniprogram.md`）。
## 7. Scripts and demo operations

- Seed personas and initial matches: `make backend-seed`
- Smoke flow: `make backend-smoke`
- Five-user onboarding/match flow: `python backend/scripts/demo_three_users_flow.py`

## 7.1 Running backend tests

Fast critical-path smoke (preferred before claiming OK):

```bash
make verify
# or: bash scripts/verify_smoke.sh
# docs: docs/verification.md
```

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
  - No heartbeat: `专属AI | 合拍 | 我的`
  - Active heartbeat: `专属AI | 心动 | 我的`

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
| `POST` | `/api/v1/match/{match_id}/request-verification` | Ask other party to upload authenticity materials (audit event) |
| `GET`  | `/api/v1/verify/doc/{doc_id}/url` | Presigned HTTPS URL for verification docs (COS or MinIO) |
| `POST` | `/api/v1/auth/wx_phone` | Bind WeChat phone from getPhoneNumber code |

### Object storage (P0-01)

- When `COS_SECRET_ID` + `COS_SECRET_KEY` are set → Tencent COS (`cos-python-sdk-v5`)
- Otherwise → MinIO (local/dev compose)
- Private docs (`id_card`/`degree`/`salary`/`video`) use `COS_PRIVATE_BUCKET` when set and store `cos://bucket/key`; clients fetch via `GET /verify/doc/{doc_id}/url`
- Avatars / `photo` use public bucket or `COS_CDN_DOMAIN`

### Rate limits (P1-05)

- `POST /user/onboard`: 10/day per user
- `POST /user/onboard-chat` and `POST /companion/chat`: 60/hour per user
- Fail-open if Redis unavailable

### New service: companion_service.py

`backend/app/services/companion_service.py` (new file). Architecture:

- Redis TTL: **30 days** per session
- Session index key: `companion_index:{user_id}` (list of session UUIDs, max 50)
- Session data key: `companion_session:{session_id}` (messages, max 200 per session)
- Sessions keyed by **UUID `session_id`**, NOT `user_id` — one user can have many sessions
- Opening message only for brand-new sessions; resuming old sessions: AI waits for user
- SSE protocol identical to `onboard_chat_service.py`: `delta` / `meta` / `done` / `error` events
- **Isolation**: companion and onboarding keep separate Redis keys / chat histories / session management. Allowed shared signal only: user-level `covered_topics` (via `get_state` / `record_topics_from_turn`) so companion **and listening_record** can soft-steer archive collection while `onboarding_stage` is still incomplete; while incomplete, both modes stay 婚恋-focused (not general chitchat). After traits are extracted, companion stays free-form. iOS AI Tab **完善档案** mode uses onboard-chat (hard steer) instead of companion.

Historical note:

- The above describes the current P3/P4 implementation, not the long-term target.
- New work must not extend this split-store pattern as if it were the final architecture.

### Discover topics: _sample_topics() upgrade path

`backend/app/api/ai.py` `_sample_topics()` function:
- Current: stage-aware lead + trait soft-bias + click_history down-rank (rule-based; no LLM ranking)
- Optional future: LLM rewrite of topic *copy* only (must not score/rank matches)

### Open TODOs (planted in code)

| File | Location | TODO |
|------|----------|------|
| `backend/app/api/ai.py` | `_sample_topics()` | Optional: LLM rewrite of topic copy (not ranking) when product wants fresher wording. |
| `miniprogram/pages/profile/profile.ts` | `onGoalTap` | Relationship goal selection is not persisted — there is no `relationship_goal` field on the `users` backend schema yet. |
| iOS `ConsentSheet` | Intro consent | Optional photo/avatar toggles to match web ConsentModal (backend fields exist). |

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

### Internal trait refresh candidate endpoints (hidden, internal validation only)

| Method | Path | Description |
|--------|------|-------------|
| `GET`  | `/api/v1/user/trait-refresh-candidates` | List candidate trait refresh signals from non-onboarding committed turns |
| `GET`  | `/api/v1/user/trait-refresh-candidates/summary` | Group internal candidates by trait_key for reviewer triage |
| `POST` | `/api/v1/user/trait-refresh-candidates/{id}/confirm` | Mark one candidate as confirmed (does not auto-overwrite `user_traits`) |
| `POST` | `/api/v1/user/trait-refresh-candidates/{id}/reject` | Mark one candidate as rejected |
| `POST` | `/api/v1/user/trait-refresh-candidates/{id}/apply` | Internal apply after confirm: writes candidate into `user_traits`, refreshes trait timestamp and invalidates related caches |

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

Extraction source priority (Phase 3 convergence step):
- Background extraction in companion/voice now prioritizes canonical `ai_turns` history by `session_id`.
- Falls back to runtime snapshots (`companion_session` / `voice_turns`) only when canonical turns are unavailable.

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

## 14. P6 additions summary — Provider-agnostic Voice Control Plane

The backend voice path is unified on `/api/v1/voice/*`. The legacy `/api/v1/realtime/ws` path has been removed to avoid dual API confusion.

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/v1/voice/session/bootstrap` | Create backend voice session, issue provider connection metadata, and return memory summary context |
| `POST` | `/api/v1/voice/session/open` | Open backend logical voice session for target mode without provider re-bootstrap |
| `POST` | `/api/v1/voice/turns` | Commit one final turn (`session_id + turn_id` idempotent), then async memory extraction |
| `POST` | `/api/v1/voice/session/finalize` | Finalize session lifecycle, backfill pending extraction, refresh summary |
| `GET` | `/api/v1/voice/session/{session_id}` | Retrieve session detail and recent committed turns |

Current mode support on `voice` control plane includes `companion`, `listening_record`, and `onboarding`.
For `onboarding` mode text turns, backend routes generation through onboarding orchestrator (topic coverage + steering), not companion prompt.
For `listening_record` text turns (triggered after「我说完了」), backend streams a reflection reply via `companion_service.stream_listening_reflection` (summarize + deepened understanding + feedback). When archive is incomplete (`needs_archive_collection`), the listening prompt switches to pre-portrait 婚恋 focus + the same archive facet steering block as companion; when complete, keeps the freer reflection prompt. Also tracks shared `covered_topics`.

### Voice data model additions

- `voice_sessions` — canonical backend session ledger (`active/finalized/...`, provider metadata, lifecycle)
- `voice_turns` — canonical committed turn ledger (final transcript/response only; no partial/chunk)
- `user_memory_summaries` — materialized bootstrap summary cache with versioning

Migration note:

- `voice_sessions` / `voice_turns` are canonical for the current voice implementation only.
- The accepted architecture target is to move long-term AI conversation history to neutral `ai_sessions` / `ai_turns` and keep `/api/v1/voice/*` as the realtime control plane.

### Design boundary

- iOS keeps low-latency audio path by connecting to provider directly.
- Backend remains source of truth for session/turn facts, memory extraction, and serving summary.
- `user_memories` continues as long-term memory store; summary tables are serving materialization, not replacement.
- Listening-record mode now follows the same control plane lifecycle (`bootstrap -> turns -> finalize`) and stores facts through `voice_turns`.

### Provider auth payload (current interim)

- `POST /api/v1/voice/session/bootstrap` `provider_session` now carries provider direct-connect auth fields for iOS runtime:
  - `ws_url`, `ws_uri`
  - `app_id`, `app_key`, `access_token`, `resource_id`
  - `start_engine_payload` (preferred StartSession JSON for companion/onboarding)
- Missing any required provider field returns `503 PROVIDER_NOT_CONFIGURED`.
- iOS voice UI must block listening state on bootstrap/provider connection failure and surface explicit error copy.
- `companion` / `onboarding` 可由用户显式切换到分段语音：文件 ASR → `/voice/text-turn` → 文字回复。
- 分段模式不是实时通话，不伪造实时字幕、用户转写或 AI 回复，也不新建历史账本。
- iOS Doubao handshake (`RealtimeEngineController`):
  1. wait WebSocket open
  2. send StartConnection as official event-only frame (no sequence)
  3. wait `ConnectionStarted` (50) before StartSession
  4. StartSession uses backend `start_engine_payload` when present, then wait `SessionStarted` (150)
  5.「重新连接」tears down socket + clears `sessionID` before open/bootstrap again
