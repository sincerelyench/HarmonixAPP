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
  - Stores the archive **three pillars** plus optional growth plan in `user_relationship_profiles`:
    1. `self_profile` — 自我画像（优缺点、感情经历、人生故事）
    2. `ideal_partner_profile` — 理想对象画像（外貌/性格/学历/地域等）
    3. `relationship_priorities` — 婚恋优先级排序
    4. `growth_plan` — 提升计划条目（由短板 + 吸引理想对象特质派生后落库，不是独立采集支柱）
  - **档案建设 / 我的（ha2 网页从 bot 列表左上头像进入 `/profile`「档案建设」；ha2 小程序 / 根小程序 / iOS 仍在「我的」tab）：**
    - 目前对你的了解：打开档案建设/「我的」时，用已存档案字段、记忆和用户原话写成一段话；了解还少时只说还不多，不编造。人格画像仍保留原话列表。
    - 人格画像：打开档案建设/「我的」时，用建档原话、日常陪伴原话，以及档案里已经理解到的句子写成。短标签不算画像。ha2 在 `GET /api/profile` 写入 `profile.personalityPortrait`（来源：建档会话、`ha2_ai_threads` 的 archive/companion、`profile.self` / `profile.ideal`）。Harmonix `GET /user/me` 的 `personality_portrait` 来自 onboarding 与 companion 的用户原话，加上关系档案句子和用户记忆。不打分、不改匹配状态。
    - 常住城市：**仅注册**（以及档案建设/「我的」补改）收集；**返回登录不要**城市/省份选择，也不要产品介绍门闸。ha2 用单个「常住城市」控件（省→市级联，覆盖全国地级市；只存市名到 `profile.city`，去尾「市」）；Harmonix 用 `users.location`。该城市写入合拍确定性匹配分（`location` 权重 0.40，同城优先），不是登录态字段。LLM 不打这个分，也不改关系状态。
    - 真实性资料只有一处，九项：照片（1–15 张生活照 + 本人录像）、工作、房产、外貌、车产、学历、身份证、婚姻、收入。上传会保存文件本身，主人可以再打开。照片只有人脸比对服务确认是同一人后才显示「比对通过」并允许使用；没接上服务时是「已提交待审」。`FACE_COMPARE_URL` 为空就不比对通过。`VERIFICATION_AUTO_APPROVE` 默认关闭。目录：ha2 `GET /api/profile/authenticity`、`POST /api/profile/authenticity/upload`，Harmonix `GET /api/v1/verify/catalog`。 ha2 网页真实性验证 UI 只在档案建设页，不另开底栏入口。
  - **Data lineage (mandatory):**
    - 提升计划初始目标/任务 ← `self_profile` 短板 + 吸引 `ideal_partner_profile` 所需特质（`improvement_coach_service.derive_seed_focus_from_archive`；LLM 可润色，不可打分/改匹配状态）
    - 虚拟理想对象初始人设 ← `ideal_partner_profile`（`ideal_girlfriend_service.derive_suggestions_from_portrait`；优先级/自我仅作辅助）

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
- **Single 心动对象:** a user may have at most one active `heartbeat` match. Confirming another while one is active returns `HEARTBEAT_ALREADY_ACTIVE` /「只能有一个心动对象」. `GET /heartbeat/matches` returns at most one row.
- Real bilateral heartbeat chat:
  - `GET /api/v1/heartbeat/matches`
  - `GET /api/v1/heartbeat/{match_id}/messages`
  - `POST /api/v1/heartbeat/{match_id}/messages`
  - `POST /api/v1/heartbeat/{match_id}/ai-suggestions`
  - `heartbeat_messages` stores real user-user messages only; AI suggestions are sidecar text and are never auto-sent.
  - Clients: iOS `RelationshipChatView`, root miniprogram `pages/chat`, ha `ChatPage` (tab label「心动」when heartbeat active).
  - Matched-user workspace shows peer status + deterministic next-step chips (AI draft intents only); does not invent match tasks or change match status.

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
- `location` weight is `0.40`, larger than any trait factor. Same city (after trimming spaces and a trailing `市`) scores `1`, different cities score `0`, a missing city scores `0.5`. The other weights are the previous trait weights scaled by `0.6`.
- Response must include `score_breakdown` (including `location`)
- LLM may format explanation text, but must not alter scoring outcome or match status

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
- Full P0 UI flow (agent-paced / personal 社交 agent) **as of P3**:
  1. App launch → `IntroGate` checks `localStorage["harmonix_intro_seen"]`
     - Not set → redirect to `/intro` (forced, no skip)
     - Set → `DiscoverPage` renders normally
  2. `/intro` — 4-step Intro (no skip buttons on any step):
     - Steps 1–3: product philosophy slides (婚恋痛点, 预期管理, 承诺陪伴)
     - Step 4: nickname / age / gender form (昵称 required to enable CTA)
     - "开始我的故事 →" → `ConsentModal` (tiered privacy consent)
     - After consent confirm → writes `harmonix_intro_seen=1` to `localStorage` → navigates to `/onboarding`
   3. `Onboarding` (agent-paced, open-ended):
      - No fixed step count; nudge chips (max 2) appear after each user message
      - 对话形状：开场先问一个简单问题。两种问法都保留，每次只用一种：邀请一个故事（人生经历 / 需要什么 / 怎么说话），或直接问一个未覆盖切面（性格、理想对象、分歧、家庭期待等）。不要只剩讲故事，也不要一次抛出整张问卷。`POST /user/onboard` 只提炼特质和解释；匹配分与 `pending → mutual → heartbeat → closed` 仍由确定性逻辑负责。提示词版本 `story_and_direct_v4`，旧 session 会失效并重开场。**ha2 / spa 婚恋档案本地建档**（`buildArchiveSystemPrompt` / `archiveOpeningMessage` / spa archive `agentBrief`）：定位自我发现（self discovery），不是婚恋咨询。基本信息之后硬顺序为「首次对话：从愿意聊的地方开始（默认推荐心动与审美；可选过去与遗憾 / 未来生活 / 被理解的瞬间 + 我想聊别的）→ 合拍式场景提问 → 其余细节」；`ARCHIVE_PROBES` 保持 24 ids，只重排/改写 `ask`（首次对话四入口占前 4：`rel_person` / `rel_past` / `life_weekend` / `rel_care`），不向用户展示「传统 vs 合拍」对照。
      - **Privacy (WeChat):** Intro consent requires勾选《用户服务协议》《隐私政策》；storage `harmonix_privacy_accepted`; root mini defers `wx.login` until accepted. Legal pages: `miniprogram/pages/legal/legal?doc=terms|privacy`. Hosted mirror: `/ha/legal/*.html`.
      - 每轮话题检测在 2 秒软超时旁路中生成最多 2 条增量认知卡片；主 SSE 不等待分析，结果可能在下一轮 `meta` 或恢复接口出现
      - 认知卡片只用于展示，不参与 `can_extract`、匹配分或状态流转；失败不生成假卡片
      - iOS 文字对话展示覆盖进度条和计数（不列出切面名称，也不介绍档案材料），并显示“对话仅你与 AI 可见”隐私提示
      - Onboarding 输入栏麦克风进入沉浸式连续对话（`VoiceChatView`），不是把一句语音塞进文字框
       - "跳过" always available → back to Discover
       - iOS Debug-only skip: `#if DEBUG` 按钮在 header 右上角，点击后直接跳过 onboarding + review 进入主 Tab；仅用于本地 UI 调试，正式包不可见
       - iOS: 在“会话历史”里执行“清空全部历史”后，会同步清掉聊天历史、人格画像、embedding 和记忆，并清掉本地 onboarding 完成标记后重新进入 `Onboarding`，但不会重新显示 `Intro`
       - Extract button appears after covered_topics ≥ 4 OR message_count ≥ 8
       - On successful extraction → `OnboardingReview`
  4. `OnboardingReview` — 3 个叙事章节：我理解的你 / 你期待怎样的关系 / 接下来可以做什么
     - 底层对齐档案三支柱：自我画像 / 理想对象画像 / 婚恋优先级（另存 growth_plan 供提升计划）
     - 用户可选择“基本准确”直接确认，或进入“我要修改”后编辑/删除标签
     - Web review confirm still continues toward matches. Root miniprogram uses「确认，去陪伴里继续聊」and opens 专属AI 陪伴.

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

## 5.2.1 豆包模型升级（2026-12）

- 默认 `DOUBAO_LLM_MODEL` 从退役中（Ark 标记 `Retiring`）的 `doubao-seed-2-0-pro-260215` 升级为 `doubao-seed-2-1-pro-260915`（1M 上下文、256K 最大输出）。生产若显式设置了旧型号环境变量，需同步更新，代码默认值不会覆盖显式配置。
- seed-2.1-pro 默认开思考：实测会把内部规划文本漏进用户可见回复（陪伴场景），且延迟 5–11s。因此 `llm_service._completion_options` 统一为所有 chat.completions 路径（补全/流式/generate 兜底/结构化/健康探测）显式关思考（`thinking: {"type": "disabled"}`）；新增豆包直调不得绕过该入口。
- 关思考后实测：聊天三场景均值 1.3–1.9s、约束遵循稳定；结构化 JSON 质量不变、延迟约 3–4s。Responses API 兜底路径行为不变。
- `onboard.turn_analysis` 的 2s 软失败旁路预算维持现状：结构化调用 3–4s 会超时，仅记警告、不影响主回复（既有设计，非本次引入）。
- 回归测试：`backend/tests/test_ai_gateway.py` 断言默认型号与真实 SDK HTTP 请求体必须携带关思考字段。

## 5.3 Embedding 治理

- `build_profile_embedding_text()` 是 onboarding、trait refresh、批量重算的唯一画像序列化入口。
- `user_embeddings` 保存 `model_name`、`embedding_dim`、`content_hash`、`schema_version`。
- 缺失、维度/模型不一致或 ANN 异常时走 plain recall，并记录 `path/reason/latency_ms`。
- embedding 仅用于候选召回，不替代确定性 `compute_score`。
- 增量重算入口：`PYTHONPATH=backend python backend/scripts/rebuild_embeddings.py`。
- 2026-12 迁移：默认 `DOUBAO_EMBEDDING_MODEL` 从退役中（Ark 标记 `Retiring`）的 `doubao-embedding-vision-250615` 升级为 `doubao-embedding-vision-251215`；同 `/embeddings/multimodal` API，实测原生 2048 维，接口零改动。生产显式环境变量需同步更新，且切换后必须跑 `rebuild_embeddings.py` 全量重算（脚本按 `model_name` 判断增量）。
- embedding 缓存键统一经 `profile_embedding_cache_key(user_id, model)` 构造（格式 `embedding:{model}:{user_id}`，含模型名）；写入与失效（onboarding、trait refresh、清空会话、批量重算）都必须走该入口，禁止手写不含模型名的键，避免换模型后 TTL 内旧向量以新 `model_name` 写库。回归测试见 `backend/tests/test_profile_embedding.py`。

## 6. Frontend behavior notes

- Current user is switched from header quick buttons
- No seeded quick users (HX-19); login uses stable openid or WeChat
- Page data uses React Query and re-fetch/invalidation patterns
- 合拍 page has **three** sub-tabs (iOS source of truth): "合拍候选" / "已表达" / "收到的心动"
  - "合拍候选": fresh pending matches (`confirmed_by_me=false`)
  - "已表达": `GET /api/v1/match/expressed-interests` (+ local confirm fallback)
  - "收到的心动": `GET /api/v1/match/received-interests`
  - Overview：顶部简洁 header（标题 + 匹配偏好 / 套餐）；「合拍看的是双向」业务说明卡（只有你符合 TA、TA 也符合你，双方都愿意继续，才会出现在这里；单方高分不算合拍）
  - Candidate actions: 申请聊天 / 申请看照片（B） / 确认感兴趣 / 不合适告诉AI；候选卡突出「为什么合拍」（`ai_reason_text`）、「合拍特质 / 需要留意」chips 与「匹配维度」
  - **空状态引导**（spa `/spa/match` + ha2 web `/match` + ha2 mini `pages/match`）：说明单方匹配分高但双向未命中；`GET /api/v1/match/empty-insight`（Harmonix）/ `GET /api/match/empty-insight`（ha2）返回 `fits_you_count` + 反向 gap 汇总（不返回名单）；用户点击展开查看原因；偏好/候选不足时 `source=placeholder` 并标明。入口：「调整我的要求条件」（打开匹配偏好 / spa 理想对象）与「提升自己」（ha2 `/ai?mode=self_improve` 进入自我提高；spa `/bot/self_improve`）。
  - 申请聊天 writes a request and real user messages only. It does not change `pending → mutual → heartbeat → closed` and does not invent the other person's reply.
  - Photo URLs are omitted until A/C membership or per-candidate B unlock (`photo_unlocked`). Existing demo billing is the paywall; no new payment provider.
  - When a photo exists, `photo_presentation=unretouched_confirmed` and the label「已确认无美颜，与真人一致」. That is a display attestation, not face detection.
  - **ha2** (`projects` web `/match` + `projects/miniprogram` + root mini): same interaction beats as iOS; ha2 uses local crush/fixture received (not FastAPI). 「查看决策」= DecisionView 信息页（非旧大图表达心动壳）。Mini keeps existing visual skin — logic/labels only.
- Profile page includes authenticity data management section (submitted vs pending items)
- Decision page shows `mutual` state banner when both sides confirmed interest

### iOS AI Tab — four switchable modes

Canonical AI surface: `UnifiedChatView` inside `MainTabShellView` (tab “专属AI”).

| Mode | Title | Content | Default when |
|------|-------|---------|--------------|
| `archive` | 完善档案 | Text via `POST /user/onboard-chat`；采集三支柱（自我/理想对象/婚恋优先级）；composer mic，语音一律陪聊（同页）；Onboarding 流程「进入语音」仍可开 `VoiceChatView` realtime | Archive incomplete |
| `companion` | 陪伴 | Text via `POST /companion/chat`; composer mic，语音一律陪聊（同页，无通话 overlay，无陪聊/倾听切换） | Archive complete |
| `plan` | 提升计划 (page: 吸引力和关系提升计划) | Embedded `ImprovementPlanView` + `/improvement/*`。Chip 默认隐藏：用户在建档/陪伴/理想对象里说到自己的缺点或想提升的点，或婉拒理由里有可练习的相处方式，才出现。`POST /improvement/draft` 带 `user_focus`（那句原话）；档案短板只是没有原话时的兜底。**preview → confirm** → tasks | Hidden until that extract |
| `ideal_girlfriend` | 理想对象 (chip/page by gender: 女/男/对象) | Embedded `IdealGirlfriendView`: 初始人设来自档案 `ideal_partner_profile` → `/ideal-girlfriend/*` chat | Manual switch only |

**iOS AI Tab composer:**
- No header「通话」/ full-screen voice entry on `UnifiedChatView`.
- Composer = text + mic + send. There is no 陪聊 / 倾听 switch.
- **Mic start**: **all clients** — only the mic button starts listening. Entering the page, finishing a turn, or opening an overlay stays silent (`autoStart={false}` on ha2 web VoiceInput). Root mini composer mic and the header call button open the same companion immersive session; they wait for that tap.
- Voice is always 陪聊: text or one voice take → immediate `onboard-chat` / `companion/chat` reply on the same page. Do not offer a mode that waits until「我说完了」.
- Live speech shows in the **conversation user bubble** (iOS AI Tab: SAUC streaming partials when configured, else honest「正在聆听…」until file ASR final; WeChat mini root+ha2: WechatSI ~3s chunks into the same bubble).
- Doubao realtime handshake remains in `VoiceChatView` for Onboarding「进入语音」and related entry points — do not regress StartConnection sequence.

**AI 倾听模式（onboarding `VoiceChatView`）UX:**
- Continuous mic capture; composer mic button is hidden (also hidden in `listening_record`).
- 「我说完了」 ends the current user utterance (onboarding: Doubao `EndASR`; listening_record: SAUC buffer → `POST /voice/text-turn`) and keeps the session open so AI continues guiding; exit is only via the close control.
- After「我说完了」in **倾听记录** (`listening_record`), AI must summarize the utterance, acknowledge deepened understanding, and give empathetic feedback (no match scores).
- Client also holds assistant TTS while the user is mid-utterance (`VoiceModePolicy.waitsForUserToFinishBeforeAssistantSpeech` for onboarding + listening_record).

**Archive complete** (aligned with backend `companion_service.needs_archive_collection` inverse / `_ARCHIVE_COMPLETE_STAGES`):
`users.onboarding_stage ∈ {traits_extracted, active, completed, confirmed}`.
iOS gate: `store.hasCompletedOnboarding` (server-reconciled via `RootRouting` / `AITabRouting`).

Default mode helper: `AITabRouting.defaultMode(archiveComplete:)`. 完善档案 / 陪伴 / 理想对象 stay switchable; 提升计划 stays hidden until `PlanOfferStore` (`hx_plan_offer_v1`). Explicit 陪伴 uses companion behavior even if archive is still incomplete (backend may soft-steer facets until stage completes).

### Discover / AI Tab — client parity (ha / ha2 / miniprogram)

Canonical AI surface matches iOS `UnifiedChatView` mode switcher:

| Mode | Label | ha (`frontend/`) | ha2 (`projects/`) | miniprogram |
|------|-------|------------------|-------------------|-------------|
| archive | 完善档案 | `POST /user/onboard-chat` + voice `onboarding` | local LLM + archive system prompt | same Harmonix APIs as ha |
| companion | 陪伴 | `POST /companion/chat` + voice companion / listening_record | local LLM companion prompt + VoiceInput | same Harmonix APIs as ha |
| plan | 提升计划 | `GET/POST /improvement/*` + `POST /draft` (`user_focus` = 触发原话) preview + tasks；session resume + `today_tasks` / `daily_brief`。Chip 默认隐藏，见上表出现条件 | local LLM coach grounded on `profile.plan_offer.focus`；没有原话才用档案短板任务 | same gate + Harmonix APIs as ha；本机 `hx_plan_offer_v1` |
| ideal_girlfriend | 理想对象* | `GET/PUT /ideal-girlfriend/profile`, `POST/DELETE /photo`, SSE `/chat` | `ha2_users.profile.ideal_girlfriend`（`POST /api/profile` 合并写入）；本机 `ha2_ideal_gf_profile` 只是照片过大时的副本 | same Harmonix APIs as ha |

\* Chip/page/prompt: `users.gender` male→理想女友 / female→理想男友 / else→理想对象. Mode key stays `ideal_girlfriend`.

**Improvement tasks:** Flow is `discover → awaiting_confirm (plan preview) → coaching`. `POST /improvement/draft` (also auto on `GET /session` when focus exists without preview) generates `plan_items` / `tasks` / `rationale` / `how_to_execute` / `expected_outcomes` while staying in `awaiting_confirm`. Clients show a collapsible **计划导读** (why=`rationale`, how=`how_to_execute`, benefits=`expected_outcomes`) before task lists in both preview and coaching. `POST /improvement/confirm` locks the draft into coaching and starts today’s tasks (reuses preview; regenerates only if missing). Tasks have **archive lineage**: self-profile weaknesses + ideal-partner attraction traits (`derive_seed_focus_from_archive` / `derive_seed_tasks_from_archive`; LLM may refine copy). Clients toggle status via deterministic `PATCH /improvement/tasks/{task_id}` (status/feedback). LLM must not invent completion or touch match state.

**今日任务 + 进展反馈:** Sessions live in Redis (`improvement_session` / `improvement_index`). `GET /improvement/session` without `session_id` **resumes the latest** indexed session (so progress persists). In `coaching`, backend deterministically selects `today_tasks` (`select_today_tasks`: unfinished pending→partial→blocked, max 2) and injects a Chinese daily brief once per Asia/Shanghai calendar day into history. Response fields: `today_tasks`, `day_index`, `daily_brief`, plus preview/intro fields `rationale` / `how_to_execute` / `expected_outcomes` / `plan_items` / `tasks`. Task status: `pending | partial | blocked | done` + optional `feedback` notes. Next open reflects updated progress / new today's tasks.

**Archive sync from specialty bots (ha2/spa web):** Ideal portrait / `marriage_priority` / `marriage_story` deposits go into readable archive memory (`archive_memory` + pillars). ha2: `POST /api/profile`. spa: local `someone_ideal_profile_v1` / `spa_archive_memory_v1` + `PATCH /user/relationship-profile` (merge lists). After a round completes (portrait ready / full dims, or ≥3 substantial specialty-bot turns), wait ~10s then push proactive on bot `archive` with copy「我对你的了解又加深了，已经存到档案里。」and inject that assistant line into the 「你的」(`archive`) thread (`lib/archive-sync.ts` + `pushBotProactive`). Not a toast. No match scoring / state transitions.

**Ideal partner portrait (mode `ideal_girlfriend`, ha2/spa web):** Addable home bot「理想对象（画像）」with compare (A/B + optional local photo anchor stub) and free-text describe modes; prefs → `profile.ideal_partner_portrait` + `profile.ideal` (no LLM scoring). **iOS/Harmonix Ideal partner:** Profile stored in `user_ideal_girlfriend_profiles`. **Initial description/personality/tags MUST come from archive `ideal_partner_profile`** (appearance/personality/education/region prefs etc.); priorities/self may annotate only. `GET/PUT /ideal-girlfriend/profile` returns `portrait` / `suggested_*` / `effective_*`; `apply_portrait` or empty personality autofills suggested. Ready requires non-empty `ideal_partner_profile` grounding (`IDEAL_GF_PORTRAIT_INSUFFICIENT` when missing). Users may still add description/photo. **Photos:** `POST /ideal-girlfriend/photo` (JPEG/PNG/WebP/HEIC, ≤10MB, same MIME ceiling as verify images) → `verification_service.upload_public_image` under `{user_id}/ideal_girlfriend/…` (COS when secrets set, else MinIO; public/CDN-style HTTPS URL). `DELETE /ideal-girlfriend/photo` clears profile `photo_url`. Session `GET /ideal-girlfriend/session` includes `photo_url` for chat avatar. **v1「根据照片」= avatar display + prompt context（外貌参考来自用户上传照片；虚拟伴侣非真人），不是 face-swap / 视频生成。** Chat SSE `/ideal-girlfriend/chat` with `ai_sessions.mode=ideal_girlfriend`. Backend reads `users.gender` for prompt/title; clients mirror gender→copy mapping and show photo as persona avatar in chat.

**Voice gap (honest):** Onboarding / dedicated `VoiceChatView` on iOS still uses Doubao realtime WS. iOS AI Tab inline mic uses SAUC streaming ASR (bootstrap credentials still come from a `listening_record` session) for live partials into the chat bubble, then companion/onboard chat; falls back to file ASR +「正在聆听…」if SAUC is unavailable. Web and mini program use file ASR (or WechatSI) + chat. AI 对话不再等「我说完了」才回应。Onboarding `VoiceChatView` 里的「我说完了」只结束当前一句并保持会话，不是陪聊/倾听切换。Full realtime Duplex is not available in WeChat mini program.

**AI Tab voice UX:** iOS stays on the composer mic. ha2 web, ha2 mini, and root mini open an immersive continuous session when the mic is tapped (not a one-shot recording). Root mini no longer waits for 「我说完了」 or a listening-record turn. Voice is always 陪聊: about 0.4s after the user goes quiet the assistant replies and asks one question, and speech can interrupt the reply. ha2 web speaks the first clause as soon as it is generated (`createReplySpeaker`), instead of waiting for the whole reply and one TTS file. A voice turn asks for at most two short spoken sentences. There is no 倾听 mode and no 陪聊/倾听 switch. Entering the page does not start the mic. Text and voice both go to the same chat reply **history**, but **TTS/audio playback is voice-mode only**: typed sends must not call `playHa2Tts` / `createReplySpeaker` (ha2 AI Tab `spoken` flag / onboarding `ChatStep` `spoken`; ha2 mini already gates on `_immersive`). spa companion chat has no TTS path. Progressive speech text streams into the **chat user bubble** (iOS: SAUC partials when `DOUBAO_SAUC_ASR_*` configured; ha2 mini: WechatSI chunks into the same user bubble; ha2 web: Web Speech interim into the same user bubble + file ASR final; file-ASR fallback shows「正在聆听…」then final). Do **not** keep a separate bottom caption card that duplicates the bubble. **Onboarding chat is different:** the mic on ha2 `ChatStep`, ha2 mini onboarding, and root mini onboarding opens an immersive continuous session (listen → reply → keep listening, barge-in while the assistant speaks). It does not stay in the text composer. Committed turns still append to the same transcript; live partials stay on the voice surface. ha2 web uses WAV ASR + chat + TTS, not Doubao realtime WS. iOS Onboarding composer mic opens `VoiceChatView` without a 陪聊/倾听 switch. ha (`frontend/`) VoiceListenOverlay also streams interim into the overlay message list. The archive button「我说完了 · 生成画像」is portrait extraction, not a listening mode.

**ha2 web chat layout (mobile):** Outer shell once, bound to `visualViewport` (`top:offsetTop; left:offsetLeft; width:vv.width; height:vv.height`, fallback `100dvh` / `100%`) + `overflow-hidden`; nested onboarding chat uses `h-full min-h-0` (not a second `100dvh`). Header/progress use `env(safe-area-inset-top)` and stay `shrink-0` while only the message list scrolls. Message list is `min-h-0 flex-1 overflow-y-auto` and autoscrolls via `scrollTop` only — never `scrollIntoView`. `/onboarding` intro still hides the 「选个话题开始」 topic row. Onboarding chat shows 「对话进度」; 高效 chat also shows the 8 theme chips in one compact row. Mobile web (`max-width: 767px`) still hides archive topic chips on legacy chat-step so the transcript is not a thin strip. Main bot `/ai?mode=archive` keeps a single compact horizontally scrollable chip row at the top (柔和 topics or 高效 8 themes); keyboard-open still collapses that row. When the composer is focused or `keyboardInset` ≥ 80px, set `data-ha2-keyboard="open"`: keep `.ha2-chat-transcript` at least `8rem` tall and collapse extra chrome (guest banner, Today card, archive progress, onboarding footer links, crush status strip). Composer is `shrink-0` with `w-full min-w-0 overflow-x-hidden` and `padding-bottom: calc(gap + max(0px, safeBottom - keyboardInset))` (spa/ha2 same idea). Row: input `min-w-0 flex-1`, mic/send `shrink-0`. The AI tab text field is inline on the page (type and send in place; no second input dialog). The visualViewport shell lifts that composer with the keyboard; focus resets `scrollTo(0,0)` to avoid bar flash. Onboarding voice uses compact mic. Do not use bare `h-screen` + `flex-1` without `min-h-0`. **Welcome / basic-info** use the same shell: scrollable body + sticky CTA footer (never `justify-between` content that grows past the clip); floating `PrivacyBadge` on welcome was clipping the「开始了解我」button — use inline variant on gate steps. ha2 mini onboarding welcome/info: `gate-scroll` + `gate-footer`.

**ha2 welcome:** The first screen is the short personal 社交 agent intro plus “我会陪你做的事”. Do not list the six archive facets on that page. **ha2 / spa archive ask order:** basic info first → memorable/刻骨铭心 relationship story → lifestyle habits → other probes. **ha2 archive progress / 生成画像:** Client heuristic counts **user** utterances only. With nickname known, opening invites the memorable-story probe; without nickname, opening asks basic info first. The bar shows percent and `n/24` only — do not list facet names or the three-pillar archive-materials sentence between the bar and the transcript. Older canned openings that include `完善档案我会帮你梳理三块` are still ignored if they show up as user text. Progress % = covered detail probes / 24 (`archiveDepthFromMessages`), one committed user reply (at least 2 characters, not a short acknowledgement) credits at most one probe. The 「对话进度」 bar stays visible after answering in 柔和 and 高效. Facet coverage is still computed for extract gating and the transient tip, but those names are not rendered under the bar. 「我说完了 · 生成画像」stays visually disabled until local `can_extract`: all six facets, or covered ≥ 4 facets with ≥4 user turns, or user messages ≥ 8. 100% is not required. Incomplete copy:「再聊几轮后可生成画像（细节 n/24）」.

**Live caption + coverage tip (all ports):**
- Voice / onboarding: show live user speech **in the conversation user bubble** while speaking (iOS Doubao/SAUC partial ASR in `VoiceChatView` + `UnifiedChatView`; ha2 web onboarding `ChatStep` + AI Tab: Web Speech interim; WeChat mini: WechatSI interim when authorized; otherwise「正在聆听…」until file ASR — no fake transcripts).
- AI 对话没有「倾听」和「我说完了」才回应的选项。Onboarding `VoiceChatView` 的「我说完了」只结束当前一句，不关闭会话。建档按钮「我说完了 · 生成画像」只生成画像。
- Backend `listening_record` text-turn can still stream a reflection via `companion_service.stream_listening_reflection` for older sessions. ha2、根小程序和 iOS 对话不再打开这个模式。
- Archive / companion: do **not** show a permanent `+0` insight strip. Transient tip when a `covered_topics` facet newly increases (~2.6s).「对你的了解加深」提示与按需连接器授权请求只在回复成功结束后触发；若本轮返回「暂时无法回复」（模型上游/网络/流中断），不弹出该提示、不创建授权请求，也不额外追加空气泡。`/api/llm/chat` 的流内错误会记录日志并经 SSE `error` 字段回传。 AI「完善档案」on ha2 web, ha2 mini, and root mini shows the progress bar and `n/24` only — not the six facet names and not a three-pillar intro under the bar. iOS shows the bar and the server facet count, still without those names. ha `frontend` Discover still has the older facet row. Welcome does not list the six facets. Shared helpers stay for counting and the tip: `projects/src/lib/ai-tab.ts` ↔ `projects/miniprogram/utils/aiTab.ts`; main mini `miniprogram/utils/aiTab.ts` / iOS `UnifiedChatView.archiveTopicLabels`.
- Companion AI: always AI-led. Archive incomplete → **婚恋-only** focus (关系期待、择偶、情感、矛盾处理、家庭规划) + proactive facet collection (shared covered_topics); no unrelated life chitchat. Archive complete → free-form but prefer emotional progress / pain points / 心理按摩. LLM must not score/rank/transition matches.
- **Today 每日简报 + 全局 Focus（ha2 web）**：`GET /api/today/brief`（`lib/today-server.ts`）按 `(user_id,date_key)` 缓存 `ha2_daily_briefs`。确定性输入：最近消息（`ha2_ai_threads` 最近 6 线程用户原话，受 `profile.today_permissions.messages` 控制）、天气（**仅** `profile.city` 用户所选城市 → open-meteo；无城市不猜默认城市）、本地新闻（Google News RSS：按 `profile.city` + `preferenceKeywords` 拉取「城市+喜好」与城市新闻并合并去重，喜好相关优先并标 `matchedPreference`；`preferenceKeywords` 由 `ha2_user_profile_fields` 的兴趣相关字段 + `profile.hobbies/interests` 确定性提取，受 `interests` 权限控制）、全局 Focus（`ha2_global_focus`）；LLM（`client.invoke`）只润色 summary / 社交·穿搭·其他 建议 / 今日任务，JSON 经 `normalizeLlmBrief` 校验补全，任意失败回退确定性 `fallbackBrief`。`POST /api/today/location` 接收浏览器定位坐标 → BigDataCloud 反查中文城市 → 写 `profile.city`/`profile.geo` 并清当日缓存。`components/today-brief-card.tsx` 在 `ai/page.tsx` 的 companion 模式顶部展示，可刷新、改城市、点「聊聊」。默认卡片高度上限 `50dvh` 并内滚；首屏保留天气、摘要、Focus、三类建议标题与今日任务，「详情」展开建议正文、本地新闻和最近消息，授权/改城市仍可达。「授权」面板控制位置/通知/最近消息/兴趣喜好/日历/联系人/通话记录/闹钟/短信阅读/运动健康/相册/本地文件/应用使用时长（`profile.today_permissions`，新增三项默认关；通知走 `Notification.requestPermission`，每天首次打开提醒一次；日历/联系人/通话记录/闹钟/短信/运动健康/相册/本地文件/应用使用时长网页端仅保存授权，实际读取需小程序/原生端）。同一简报注入 `buildCompanionSystemPrompt`，禁止编造输入里没有的信息。全局 Focus 由 `lib/global-focus.ts` 在所有 bot 的 `sendMessage`（含 onboarding、plan offer、custom bot）里确定性抽取（`extractOwnGrowthFocus` + 目标句 cue，排除疑问/否定），写 localStorage `ha2_global_focus_v1:<userId>`、upsert 本地 PA Focus（`enrichAgentBrief` 跨 bot 注入）并 `PUT /api/global-focus`；`GET /api/global-focus` 回填本地。Today 任务围绕 Focus 推进一小步；LLM 边界仍是只润色/建议，不打分、不排序、不改匹配状态。**每日主动消息**：`lib/today-proactive.ts` 在 07:00 Asia/Shanghai 后为有 `profile.city` 的用户按 `(user_id,date_key)` 去重生成 Today 主动 companion 消息（确定性拼接简报，不新造信息），写入 `ha2_proactive_messages` 并追加到 `ha2_ai_threads` companion 线程；`src/server.ts` 每 10 分钟调用本机 `POST /api/today/proactive/dispatch`（本机 Host + `x-ha2-internal` 校验，支持 `?force=1`）。前端 `GET /api/today/proactive` 在历史加载/每 5 分钟/恢复可见时拉取并注入 companion 线程，未读时 `pushBotProactive` 红点与（授权后）每日一次浏览器通知，打开 companion 时 `POST /api/today/proactive` 标已读并清红点。**每日档案主动提问**：档案不足时（`archive` 线程探测 < 24 且 V1.1 必需字段未全部 settled）`lib/archive-proactive.ts` 每天 07:00 Asia/Shanghai 后为有 profile 的用户生成一条「自我发现」主动消息（自我发现 n/24、档案字段进度、还可以聊的主题、下一题；无新闻/短信/Today/Focus），写 `ha2_proactive_messages`（`bot_id='archive'`, `kind='archive_question'`）并追加 archive 线程；档案足够则写 `kind='archive_done'` 标记跳过。`/api/today/proactive?bot_id=archive|companion` 分别读写，dispatch 同时调度两类消息，前端分别注入线程、红点与通知（「自我发现来消息了」）。**连接器与记忆（ha2 web）**：`lib/connectors.ts` 定义国内版 `feishu/dingtalk/tencent_docs/email` 与国际版 `google/notion/github` 目录及逐范围 scope；`ha2_connector_settings` 存当前版本（`PUT /api/connectors`），`ha2_connector_scopes` 存逐范围状态（`not_requested → pending → granted/denied/revoked`），`ha2_memory_items` 存统一记忆（`source ∈ connector|conversation|manual`）。渐进式授权：`sendMessage` 调 `POST /api/connectors/request`（`{text}` → 服务端 `detectConnectorNeed` 仅在真正需要时创建 `pending`，已授权/已拒绝/已撤回不重复请求），聊天输入框上方展示按需授权卡，`POST /api/connectors/decide` 处理 `grant|deny|revoke`；`revoke` 同时删除该连接器+范围的 `source='connector'` 记忆。记忆两条路径：连接器摘要只能经内部 `POST /api/connectors/sync`（校验 `x-ha2-internal` + 该范围 `granted` + 服务端 OAuth 凭证齐全，否则 403/503）写入；日常对话在发送时由 `connector-memory.ts` 的 `extractConversationMemories` 确定性抽取用户第一人称偏好/关注点/近况写 `source='conversation'`（排除疑问与敏感内容）。`GET /api/memory` 返回列表与确定性 `brief`，发送消息前注入系统提示（明确记忆只影响方案、不产生授权，未授权范围不得读取/编造）；`DELETE /api/memory?id=` 或 `?source=conversation|connector|manual|all` 可撤回；设置页 `components/connector-panel.tsx` 提供版本切换、逐范围授权/撤回、记忆查看/撤回与手动补充。当前服务端未配置任何连接器 OAuth 凭证，界面明确显示「未配置 OAuth」，只记录授权选择不读/不同步真实数据；详见 `docs/connectors-and-memory.md`。


**Canonical TTS speakers (timbre):** Doubao speakers match iOS `VoiceToneOption` (`zh_female_vv_jupiter_bigtts` 维维 / `zh_female_xiaohe_jupiter_bigtts` 小荷 / `zh_male_yunzhou_jupiter_bigtts` 云舟 / `zh_male_xiaotian_jupiter_bigtts` 小天). Realtime bootstrap default remains iOS `VoiceToneOption.default` (维维) via backend `Settings.doubao_realtime_tts_speaker` (`DOUBAO_REALTIME_TTS_SPEAKER` / `DOUBAO_TTS_SPEAKER`) → `/voice/session/bootstrap` `start_engine_payload.tts.speaker`. Realtime TTS audio must be `pcm_s16le` @ 24000 mono (not bare `pcm`/OGG Opus) so iOS `RealtimeAudioPlayer` can convert Int16→Float32 cleanly. **ha2 web TTS** (`POST /api/tts` + `playHa2Tts`): pass iOS jupiter ids from `speakerForUserGender(logged-in gender)` — male→维维, female→云舟, unknown→维维; server `toHttpTtsSpeaker` maps to seed-tts-2.0 uranus (`vv`/`xiaohe` keep name; 云舟→`zh_male_m191_uranus_bigtts`, 小天→`zh_male_taocheng_uranus_bigtts`). Browser `speechSynthesis` is **opt-in only** (`allowBrowserFallback: true`) — never default (wrong timbre; previously hid jupiter/resource mismatch). **Unavoidable delta:** iOS realtime dialog (`*_jupiter` over dialog WS) vs web HTTP unidirectional (`*_uranus` / seed-tts-2.0) can still sound slightly different even after mapping; iOS also lets the user pick tone and does **not** apply gender-opposite. Helpers: `projects/src/lib/tts-speaker.ts`. ha2 miniprogram (`projects/miniprogram`) immersive voice wires `/tts` with the same gender-opposite + HTTP mapping (`utils/tts.ts` / `utils/ttsSpeaker.ts`) plus PCM-frame barge-in (`utils/bargeIn.ts`). Root Harmonix miniprogram may call FastAPI `POST /ai/text-to-speech` when configured; otherwise ASR + text. Prefer `projects/miniprogram` when the user says「小程序」unless they name the root package.

ha AI Tab lives in `frontend/src/pages/Discover.tsx` (RouteGate allows incomplete archive on `/`). ha2 home is `projects/src/app/ai/page.tsx` — **Grok-style bot list** (`BotListHome`; no bottom tabs; ha2 visual tokens). **Layout:** `archive` = centered primary small icon, default name 「自我发现」 (user-renamable); other bots flat under 「你新建的bot」(no 「更多助手」/nested sub-bots); bottom nav tabs: 「bot」→ `/ai`, 「合拍」→ `/match` (match removed from bot list). Same pattern on spa `projects/spa/src/components/bot-list-home.tsx`. **Default visible:** archive + 合拍(`match`) + 日常生活记录(`companion`, list label「日常生活记录」, defaultOn+fixed); **心动(`crush`)** only when heartbeat active; 理想对象 / other presets / customs hidden until 「+」 (red-yellow dots unchanged when shown). Top-left avatar → `/profile` 档案建设; top-right search + **+**（describe → invent via `POST /ha2/api/bots/invent`, or add catalog bots）. **Fixed (cannot delete when shown):** `archive` / `match` / `crush` / `companion`. Other catalog + `custom_*` are addable/deletable. Prefs: `localStorage` key `ha2_home_added_bots` + durable `ha2_users.profile.home_bots` `{ addedIds, removedIds, customBots }`. List catalog `HOME_BOT_CATALOG` in `projects/src/lib/home-bots.ts`: shell fixed four above; addable presets include `ideal_girlfriend`、`marriage_priority`、`marriage_story`、gated `plan`, `self_improve` + info bots; plus appended `custom_*` bots. `home-bot-unlock` is archive → core home shell only (no timed specialty auto-reveal). **Progressive create tips** (`progressive-bot-tips.ts` ha2+spa): at archive understanding ~25/50/75% (ha2 probe bar; spa substantial turns/24) prompt 婚恋优先级 → 婚恋故事 → 理想对象 under progress + on home; create adds catalog id to `addedIds`. Tap AI/custom bot → full-screen chat with back to list; tap 合拍/心动 → `/match` `/crush` with `BackToHome`. Threads in `ha2_ai_threads` by mode (including `custom_*`). Mini program AI Tab is `miniprogram/pages/discover/` (chip + tab bar; companion chip label「日常生活记录」).

Legacy P3 Discover-only companion overlay is replaced by the four-mode surface above.

### ha2 mini program (`projects/miniprogram/`)

- Separate package from root `miniprogram/`; open `projects/` in 微信开发者工具 (`miniprogramRoot: miniprogram/`).
- Calls **ha2 Next APIs** (not Harmonix FastAPI): 默认 `https://yqchen.blog/ha2/api`；本机 `http://127.0.0.1:5001/api`（设置页 / `ha2_api_base`）。东京 HTTP `http://8.216.53.29/ha2/api` 仍可用。
- Auth: email/login password → `token` in JSON + `Authorization: Bearer` / `X-Ha2-Session` (web keeps httpOnly cookie).
- **Privacy / WeChat review:** login + register require勾选《用户服务协议》《隐私政策》 before email/account submit; pages at `pages/legal/legal?doc=terms|privacy`; flag `harmonix_privacy_accepted`. Root Harmonix mini: same docs + Intro consent checkboxes; `wx.login` deferred until accepted.
- ha2 **web**: no bottom tabs — Grok bot list; 合拍 bot hides while crush status is `mutual`. ha2 **miniprogram** tabs: 专属AI | 合拍 | 心动 | 我的（合拍 hides while mutual）. 成功结束 / 我退出 sets `closed` and shows 合拍 again. Details: `docs/ha2-miniprogram.md`.
- ha2 demo `111@111` / 林清 seed removed (HX-19). Crush UI still follows toolbox + status strip for real mutual rows.
- First info step collects nickname, age, gender, and required current city (`profile.city`). City is merged into `ha2_users.profile` and used to rank ha2 match fixtures: same city first. Onboarding summary: structured cards (not JSON dump); generating the portrait persists `POST /onboarding/save` `action: finish` (messages + summary on `ha2_users.profile` and the same `ha2_onboarding_sessions` row). Confirm still calls `/onboarding/save` + `POST /profile`. Reopen restores `GET /onboarding/save?latest=1` or skips to AI when `profile` is non-empty. Explicit redo is `/?redo=1`. Do not wipe local onboarding state while the auth snapshot is still empty. A completed profile must not paint the localStorage transcript before `router.replace("/ai")`. AI tab modes persist in `ha2_ai_threads` via `GET/PUT /api/ai/history`. After the portrait is saved, open 陪伴 (not 完善档案). The companion opening says understanding continues and invites everyday stories, relationship feelings, and past life experiences. If companion has no user turns yet, still stay on 陪伴. Profile / edit / history pages read `GET /api/profile` and `GET /api/onboarding/save`, not `onboarding-profile` localStorage. Empty `messages: []` must not overwrite a stored transcript; profile JSON updates merge.
- Host deploy: systemd ha2 must use `127.0.0.1` for DB/Redis (not docker DNS `postgres`).

## 6.1 WeChat Mini Program parity notes

- User may explicitly request mini program work (overrides default “ignore miniprogram”).
- Native Harmonix mini program lives under `miniprogram/` (TypeScript, custom tab bar). ha2 port: `projects/miniprogram/`.
- AI Tab three modes + companion voice are on `pages/discover/` (see `docs/miniprogram-ai-tab.md`). After onboarding review confirm, root mini opens 专属AI 陪伴 (`hx_land_companion`), resumes the latest companion thread or shows the story invitation, and does not return to 完善档案 just because the archive transcript still exists. The virtual-partner editor stays a short card above that chat. Login after intro shows the city picker and writes `users.location`.
- API base (`miniprogram/config.ts`): **develop 默认** `http://127.0.0.1:8000/ha/api/v1`；trial/release 用东京 CVM `http://8.216.53.29/ha/api/v1`。可用 `wx.setStorageSync('harmonix_api_base', ...)` 覆盖。DevTools 须「不校验合法域名」。历史域名 `https://yqchen.blog` 若 ICP 未备案会被拦截。
- Login identity: do not `store.reset()` / `clearStorageSync` on launch. Reuse the JWT. Without `WECHAT_*`, `POST /auth/wx_login` treats `code` as `users.openid` (`identity_mode=dev_openid`) — a new code is a new user, so the client stores `harmonix_stable_openid` and resends it. `identity_mode=wechat` uses jscode2session and must not reuse the js code. Demo codes 101–115 were removed.
- Open `miniprogram/` (root Harmonix) or `projects/` (ha2) in DevTools; public `appid` is `touristappid`, real AppID goes in `project.private.config.json` (do not use invalid `__LOCAL_WECHAT_APPID__`).
- Root + ha2 `app.json` include `plugins.WechatSI` after MP authorization; open with real AppID in `project.private.config.json`. Do **not** declare the plugin on unauthorized / tourist AppIDs — DevTools will refuse to start.
- Mini program tab mode (custom tab bar; both pages stay in `app.json` `tabBar.list`):
  - `专属AI | 合拍 | 心动 | 我的` → `pages/matches` + `pages/chat` (or ha2 `match` + `crush`)
  - Hide 合拍 while `GET /heartbeat/matches` is non-empty (ha2: a `mutual` crush). Show it again after 成功结束 or 一方退出 (`POST /heartbeat/{id}/end` or ha2 `POST /crush` `action=end`).
  - 心动 shows empty state when no heartbeat.
  - After both-side confirm → `wx.switchTab` to 心动.
  - `pages/chat` must use real heartbeat APIs (not `/chat/send-demo` or localStorage fake partner replies). AI toolbox fills draft only via `/heartbeat/{id}/ai-suggestions`.
- Streaming uses `wx.request({ enableChunked: true })`; cancel via `requestTask.abort()` + abort-id guards.
- Voice recording: prefer WechatSI short-chunk progressive captions into the chat user bubble when plugin available; else `wx.getRecorderManager` → `POST /ai/speech-to-text` (root) or `/asr` (ha2) → chat / `/voice/text-turn`. Do not rely on `onRecognize` alone (broken on 0.3.5+).

### AI Tab parity matrix

| Feature | iOS | ha | ha2 | miniprogram |
|---------|-----|----|-----|-------------|
| 四模式切换（含理想对象） | ✅ | ✅ | ✅ web+mini | ✅ |
| 默认模式按档案完整度 | ✅ | ✅ | ✅ | ✅ |
| 完善档案 onboard-chat | ✅ | ✅ | local LLM | ✅ |
| 陪伴 companion chat | ✅ | ✅ | local LLM | ✅ |
| 提升计划 coach API | profile view | ✅ improvement API | local LLM confirm | ✅ improvement API |
| 理想对象建档+对话 | ✅ `/ideal-girlfriend` | ✅ | `ha2_users.profile` + `/llm/chat` | ✅ `/ideal-girlfriend` |
| 倾听/陪聊 realtime Doubao | ✅ | text-turn approx | VoiceInput approx | text-turn approx |

ha2 小程序包：`projects/miniprogram/`（调 ha2 `/ha2/api`，三模式 + RecorderManager ASR；见 `docs/ha2-miniprogram.md`）。
## 7. Scripts and demo operations

- Purge leftover demo personas 101–115: `make backend-purge-demo` (alias `make backend-seed`)
- Smoke flow: `make backend-smoke` (uses stable openids, not 101/102)
- `demo_three_users_flow.py` retired (HX-19)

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
- `Onboarding` — refactored to agent-paced open dialogue (no fixed 5-step script)
- `OnboardingReview` — post-extraction confirmation card with editable/deletable trait tags
- Temporary dual-tab navigation (all active clients — iOS / root miniprogram / web `frontend` / ha2):
  - `专属AI | 合拍 | 心动 | 我的`
  - 合拍 = matches / pending→mutual，可申请聊天；心动 = heartbeat hub（无 active heartbeat 时 empty state）
  - Active heartbeat hides 合拍. `hasHeartbeat` is that gate, not only a badge.
  - After both-side confirm (`status == heartbeat` / ha2 mutual), **navigate to 心动 tab**
  - End with 成功结束 or 一方退出 → `closed`, clear `heartbeat_match_id`, show 合拍 again

## 9. P1 additions summary (Week 2)

- `matches.interest_priority INT` — user-set priority ordering; NULL = unset
- `matches.wait_deadline TIMESTAMPTZ` — deadline for other party to respond; NULL = no deadline
- `GET /api/v1/match/received-interests` — returns matches where the other party confirmed interest in the current user; response schema `ReceivedInterestsResponse`
- `GET /api/v1/match/expressed-interests` — interests expressed by current user + other-side response
- Match monetization (demo pay; LLM must not score/transition):
  - `GET /api/v1/match/billing/catalog` — plans A `guarantee_3y` ¥2000 (3y unmarried refund promise UI), C `lifetime` ¥500 (no refund), B `per_action` ¥10
  - `GET /api/v1/match/billing/status` — active coverage + unlocked candidate ids + extra slots
  - `POST /api/v1/match/billing/purchase-plan` `{plan_code, confirm:true}` — A or C
  - `POST /api/v1/match/billing/purchase-action` `{action: unlock_photo|add_match_slot, candidate_user_id?, confirm:true}` — B
  - A/C cover photo unlock + add-slot without ¥10; B is per person / per add. Refund for A is **产品承诺/待人工**，不是自动退款。
  - `MatchItem.photo_unlocked` + locked responses omit `profile.photo_url`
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

`POST /api/v1/companion/chat` also accepts optional `agent_brief` / `agent_title` for 合拍 AI Personal Agent mode (general social personal 社交 agent; skips archive steering when brief is set; still no match scoring). Default companion/onboard prompts are also personal 社交 agent language (not dating-counselor). `POST /api/v1/bots/invent` polishes custom-bot metadata (heuristic fallback). SPA invent then seeds the first user turn via companion chat. See `docs/hepai-spa.md`.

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


## First-login immersive onboarding (ha2 web, 2026-12-19)

- After login/register, incomplete users land on `/onboarding` (not `/ai`): full-screen immersive 「你的」 chat with breathing Aura, product/self-discovery/confidence intro copy, and V1.1 field-level turn API (`/api/profile-fields/turn`).
- Two information-gathering styles are selectable on intro: 「柔和」(flexible natural conversation) and 「高效」(direct Q&A using a curated 8-dimension list, 4 questions each — 个人背景 / 家庭环境 / 成长经历 / 情感经历 / 性格与沟通 / 生活方式 / 婚恋规划 / 伴侣期待 — asked straightforwardly in that order; mapped onto V1.1 field keys; skips LLM small talk in the UI, advances one curated question per turn, resumes from the first unanswered question from the coverage matrix, uses `entry_key=null`. 高效 does not show or jump via 心动与审美 / 过去与遗憾 / 未来生活 / 被理解的瞬间 topic chips). Choice is stored in `profile.onboarding_v11_style` (`flexible|direct`). `/onboarding` intro still does not show the 「选个话题开始」 topic row. Before starting 自我发现, the intro requires choosing gender with the existing profile options 男 / 女 / 其他 (`male` / `female` / `other`) and saves the choice to `ha2_users.gender`. 柔和 starts with 「开始柔和」 and the default 心动与审美 opening question; 高效 starts with 「开始」. Onboarding chat shows 「对话进度」 (`n/24`). 高效 onboarding chat shows the 8 theme chips at the top, same compact row pattern as the main bot; tapping a theme asks that theme's next unanswered direct question. 柔和 onboarding chat still does not show the four story-topic chips. Main bot `/ai?mode=archive` shows mode-aware chips at the top: 柔和 keeps 心动与审美 / 过去与遗憾 / 未来生活 / 被理解的瞬间 plus existing 「我想聊别的」「暂时跳过」; 高效 shows the 8 dimension chips and tapping one asks that theme's existing `DIRECT_ONBOARD_QUESTIONS`. 高效 opening introduces those 8 themes and does not recommend 心动与审美 or the other story topics. 柔和 opening stays the story-topic invite. Mobile main-bot chips stay one compact horizontally scrollable row.
- First-conversation opening (flexible style): 「比起你的条件，我们更想知道你是谁。不如从一个你愿意聊的话题开始。」 The four entries A 心动与审美 (default) / B 过去与遗憾 / C 未来生活 / D 被理解的瞬间, plus 「我想聊别的」, remain in the archive registry and on the main bot; `/onboarding` currently does not render those chips. Entries only set the opening question; after that the turn request uses `entry_key=null` so the flexible chat keeps covering the full 婚恋档案 V1.1 field list (8 dimensions incl. 相处/沟通方式) in registry order; the system prompt asks the model to naturally follow the first uncovered field, one question per turn, sensitive items skippable. chat mode 「柔和 / 高效」 can also be switched anytime from the `/onboarding` header and from the main bot「自我发现」(`/ai?mode=archive`) header; the choice is persisted per user (`localStorage` + `profile.onboarding_v11_style`). 高效 on the main bot asks the same 8-dimension questions in order. Main bot chips follow the current mode and sit above the transcript: 柔和 topic chips, 高效 8 theme chips. Mobile main bot keeps a single compact chip row; keyboard-open still collapses it. 「先到这里，进入合拍」 is always available (onboarding does not show 「暂时跳过」 or 「先逛逛」 buttons). 「重新开始」 clears the current onboarding turn and returns to the intro (after confirm; starts a fresh session id). Each turn replies to what the user just said and asks at most one core question; first conversation avoids asking income / 房车 / 父母职业. B falls back to 曾经心动或错过的经历 when the user has no relationship experience. The backend `/api/profile-fields/entry-topics` six-topic registry remains for compatibility and next-question constraints. On exit, onboarding messages are synced into the main bot `archive` thread when it has no user turns; entering 主 bot shows topic chips and `n/24` progress (ha2 web/Spa). Latest explicit topic pick/other/skip intent wins in `buildArchiveSystemPrompt`.
- Skip is always available ("先逛逛" / "先到这里，进入合拍"). Completion/skip calls `POST /api/onboarding/complete`, writing additive JSONB keys to `ha2_users.profile` (`onboarding_v11_completed_at`, optional `onboarding_v11_entry_key`, `onboarding_v11_mode`); per-user localStorage key `ha2_onboarding_v11_done_v1:<userId>` is only a fallback. On completion, navigate to `/ai?mode=archive`: the main bot「自我发现」(archive) chat opens directly with the synced onboarding transcript so discussion continues, instead of landing on the bot list.
- `/ai` and `/` redirect incomplete users back to `/onboarding`; completed users go to main AI tab. `?redo=1` (profile 「重新体验引导」) allows re-experiencing the immersive onboarding without deleting profile fields.

## Pre-registration guest experience (ha2 web, 2026-12-26)

- 未注册访客可在注册前按产品 onboarding 流程体验：`POST /api/auth/guest` 创建 `ha2_users` 访客行（`guest-<uuid>@guest.ha2.local`，随机密码不可登录）并签发会话，cookie 为独立的 `ha2_guest_session`（与真实 `ha2_session` 隔离，中间件只在真实 `${HA2_SESSION_COOKIE}` 存在时重定向 `/login`、`/register`）。
- 入口：无会话访问 `/` 由中间件/根页面导向 `/onboarding`；`/onboarding`（`ImmersiveFirstLogin`）、`/ai`、`/match`、`/crush`、`/profile` 在 `AuthProvider` 判定无用户时自动调用 `ensureGuestSession()` 并刷新会话，不再跳 `/login`。访客完成沉浸式引导后直接进入 `/ai?mode=archive` 打开主 bot「自我发现」对话并延续 onboarding 内容（不先展示 bot 列表）；`/api/auth/session` 返回 `user.isGuest` 供前端识别。
- UI：`BotListHome`、onboarding 页、`/ai` 对话页、档案页显示「体验模式 · 注册保存」提示与 `/register` 入口；登录/注册页对访客不自动跳转，并提示体验记录会在注册/登录后保存。档案页访客的账户菜单项为「注册 / 登录保存」。
- 合并后回跳：访客会话下完成注册/登录时（`guestId` 存在），已引导完成→`/ai?mode=archive` 直接打开主 bot「自我发现」对话继续同一话题（访客 archive 线程已随迁移保留），未完成→`/onboarding`；普通返回登录仍走 `/ai`。
- 合并：`POST /api/auth/register` 与 `POST /api/auth/login` 若带有效 `ha2_guest_session`，在 `lib/guest-server.ts` 的 `migrateGuestDataToUser` 事务中把访客数据迁入目标账号（`ha2_users.profile` 以目标账号优先浅合并；profile fields/events/consents、onboarding_sessions、ai_threads、global_focus、connector settings/scopes、memory_items、daily_briefs、proactive_messages、crushes、photo_unlocks、harmony/authenticity/match 记录按唯一键去重后搬迁），随后删除访客用户行、销毁访客会话并清除 `ha2_guest_session` cookie；客户端 `migrateGuestLocalState` 复制按用户 id 隔离的 localStorage（onboarding 进度/完成标记、global focus、通知/推送键等）。冲突一律保留目标账号已有数据。
- 隔离：访客不出现在合拍 `empty-insight` 的候选池（peer 查询排除 `@guest.ha2.local`），也不进入 `archive-proactive` / `today-proactive` 每日主动消息调度。访客登录不可用；注册/登录仍按既有 city 规则收集常住城市。测试时可创建访客行后注册，确认引导状态与字段随账号保留。
