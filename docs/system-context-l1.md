# Harmonix (合拍实验室) System Context L1 (Token-Minimized)

Purpose: ultra-compact context for agents before coding.

## Product

- Chinese name: 合拍实验室 / English name: **Harmonix**
- Domain: serious relationship matching + AI coaching MVP
- Core path: Intro (4-step, forced on first launch) → Onboarding (counsellor-paced) → OnboardingReview → Matches → mutual confirm → heartbeat
- Navigation: **temporary dual middle tabs (all clients)** — `专属AI | 合拍 | 心动 | 我的`（合拍与心动同时展示，暂不互斥改名）；one-sided「确认心动」仍为 mutual 时 合拍流程不变；双方确认至 `heartbeat` 后 **跳转心动 tab**
- 合拍 Tab（iOS 为准）: 合拍候选 / 已表达 / 收到的心动；照片默认锁定，A¥2000三年保障包或C¥500永久会员可覆盖，否则B¥10/次解锁或加对象（演示支付）
- 心动 tab: **only one 心动对象** at a time; empty state when none; private workspace = real bilateral chat + status strip + next-step AI draft chips + toolbox; never auto-send / impersonate peer; LLM must not score or transition matches
- Entering a second heartbeat while one is active is rejected (`只能有一个心动对象`); list APIs return at most one active heartbeat
- AI Tab modes (iOS / ha / ha2 / miniprogram): 完善档案 | 陪伴 | 提升计划 | 理想对象 — switchable anytime
  - Archive incomplete (`onboarding_stage` not in traits_extracted/active/completed/confirmed) → default 完善档案
  - Archive complete → default 陪伴
  - **完善档案三支柱**（必须收集）:
    1. 自我画像 — 优缺点、大致感情经历、人生故事
    2. 理想对象画像 — 外貌/性格/学历/地域等
    3. 婚恋优先级排序
  - 完善档案: onboard-chat (+ 同页麦/陪聊|倾听); Onboarding「进入语音」仍可开 Doubao realtime `VoiceChatView`
    - **六切面**（工作与日常 / 理想关系 / 处理矛盾 / 生活方式与价值观 / 家庭与婚姻期待 / 自我认识；= backend `TOPIC_LABELS_ZH`）映射三支柱；AI「完善档案」UI 在副标题下列出六切面进度芯片（covered ✓ / pending），由 `covered_topics` 驱动；覆盖增量 tip 仍保留
  - 陪伴: companion chat; soft archive steer while incomplete
    - Archive incomplete (`needs_archive_collection`): companion + listening stay 婚恋-focused (关系期待/择偶/情感/矛盾/家庭规划) and collect facets; no unrelated chitchat
    - Archive complete: free-form emotional support / 心理按摩 OK
  - 提升计划 (chip; page title 吸引力和关系提升计划): discover → **plan preview** → confirm → **tasks + progress** → coaching
    - **计划导读（why/how/benefits）**：进入提升计划主界面先展示「为何给你这份计划」（`rationale`）、「怎么执行」（`how_to_execute`）、「完成后有什么好处」（`expected_outcomes`）；可「知道了」收起，仍可展开。确认前与 coaching 阶段均可见。
    - **确认前预览**：计划内容（步骤/任务）+ 上述导读字段；`POST /improvement/draft` 生成预览，`POST /improvement/confirm` 才进入 coaching / 今日任务
    - **初始目标/任务血缘**：自我画像短板 + 吸引理想对象所需特质（确定性派生优先；LLM 可润色，不可打匹配分/改状态）
    - **今日任务**：确认后按进度确定性选出（pending→partial→blocked）；打开会话时 AI 主动注入当日简报；用户可反馈 已完成/部分完成/卡住了 + 笔记（`PATCH /improvement/tasks/{id}`）
    - `GET /improvement/session` 无 session_id 时恢复最近会话（非每次新建）；awaiting_confirm 且无预览时会自动 draft
  - 理想对象 (mode key `ideal_girlfriend`): chip/page/prompt follow `users.gender` — male→理想女友, female→理想男友, unknown/other→理想对象
    - **初始人设血缘**：必须来自档案 `ideal_partner_profile`（可补描述/照片）；禁止无关模板人设；no match scoring
    - **v1 根据照片**：上传照片 → COS/MinIO 公开 URL 存 `photo_url` → UI 作虚拟人头像 + system prompt 注明外貌参考（非真人/非换脸视频）；SSE 对话复用 `/ideal-girlfriend/chat`
  - iOS AI Tab / ha2 mini: 无右上角「通话」全屏入口；composer = 输入 + 麦 + 发送；下方全局 陪聊|倾听（均可文字+语音）；识别过程写入对话区用户气泡
  - **开麦策略**：**所有客户端**（iOS / ha web / ha2 web / root+ha2 小程序）= 仅用户点麦克风才开始听（进 AI Tab / 切 陪聊|倾听 / 回合结束 / overlay 打开均不自动开麦）。全屏「通话」overlay 亦同：打开后 idle，点麦才收音。
  - Web/miniprogram: ASR（或 WechatSI）+ chat / `/voice/text-turn`；iOS AI Tab inline：优先 SAUC 流式 ASR（边说边出字进用户气泡），失败再回退文件 ASR；「我说完了」结束倾听本轮并保持会话
  - ha2 mini (`projects/miniprogram`) + root mini (`miniprogram/`): WechatSI 短 chunk 渐进字幕进用户气泡；用已授权真实 AppID
- **ha2 web TTS**: Doubao speakers + gender-opposite (`speakerForUserGender`: 男→维维 / 女→云舟); client keeps iOS `*_jupiter_bigtts` ids, `/api/tts` maps to HTTP `*_uranus_bigtts`; browser TTS opt-in only (`allowBrowserFallback`)
- Welcome page: **deleted** (P3). Replaced by Intro Step 4 (profile form + ConsentModal).

## LLM Boundary

- LLM allowed only for:
  - trait extraction
  - explanation generation
  - chat suggestion (onboarding counsellor + companion chat)
- LLM not allowed for scoring/ranking/state transitions

## Runtime Stack

- Backend: FastAPI async (`backend/app`)
- Data: PostgreSQL + pgvector, Redis, MinIO (local/dev) or Tencent COS when `COS_SECRET_ID`/`COS_SECRET_KEY` set; presigned via `GET /verify/doc/{doc_id}/url`
- Frontend: React + TypeScript (`frontend/src`)
- iOS app: native iOS client (active client track). Default API `http://8.216.53.29/ha/api/v1`.
- Mini Program: native WeChat + TypeScript (`miniprogram/`, active client track in parallel with iOS). Root package default API is the same FastAPI URL (develop/trial/release). ha2 port at `projects/miniprogram/` — base URL change is PR https://github.com/sincerelyench/HarmonixAPP/pull/11; see `docs/ha2-miniprogram.md`.
- **One backend:** Harmonix FastAPI at `http://8.216.53.29/ha/api/v1` for iOS, root mini, and ha web. ha2 web (`projects/src`) still calls same-origin Next `/api/*` for chat/ASR/TTS.
- **Conversation entry:** ha2 AI chat states are canonical. Root mini `pages/discover` and iOS `UnifiedChatView` show the icon as **正在听** (mic open) or **AI 正在说** (assistant stream). No new TTS pipeline.
- Tokyo CVM `8.216.53.29` (native, no Docker; shared with iPitch/Keel): FastAPI `127.0.0.1:18000` via `/ha/api/`; web `/ha/`; ha2 `/ha2` → `:15000`. Do not bind `:8000`.
- Active debug: iOS real device + miniprogram (network assumptions must follow each client’s constraints)
- AI providers: Doubao only (Ark for chat/embedding, Speech for ASR/realtime)
- Embedding dimension baseline: `2048`
- Embedding 记录包含 model / dim / content hash / schema version；不一致时 plain recall 降级

## Critical Services

- `backend/app/services/user_modeling.py`: onboarding trait extraction + embedding update
- `backend/app/services/match_engine.py`: deterministic scoring + match upsert + received-interests query
- `backend/app/services/decision_engine.py`: heartbeat eligibility and transition rules
- `backend/app/services/llm_service.py`: structured output and generation wrapper
- `backend/app/ai/`: provider-neutral capability gateway；不拥有历史或业务状态
- Current pre-convergence chat services:
  - `backend/app/services/onboard_chat_service.py`: counsellor-paced onboarding chat (current implementation, transitional)
  - `backend/app/services/companion_service.py`: companion chat; archive-directed facet steering while onboarding incomplete, free-form after archive complete (transitional)
  - `backend/app/services/voice_ledger_service.py`: voice session/turn ledger (current implementation, transitional)
- Target architecture: unify canonical AI history under `ai_sessions` + `ai_turns`; do not treat current split ledgers as the long-term model

## Critical Rules

- Matching score must stay deterministic and auditable
- Heartbeat eligibility = score + stage + status rules (no LLM decision)
- API errors should be explicit and front-end friendly
- Do not silently degrade critical paths without clear product intent
- Current migration note:
  - existing onboarding/companion/voice stores are still separate in code today
  - future work must converge canonical history into `ai_sessions` + `ai_turns`
  - do not add another independent AI chat ledger
  - voice realtime 失败只能由用户显式切换到分段语音；fallback 仍复用现有账本

## Demo Defaults

- Quick users in UI: `101~105`
- Seed data script: `backend/scripts/seed_demo.py`
- Demo flow script: `backend/scripts/demo_three_users_flow.py` (5 users)

## Read Order for Agents

1. `docs/agent-error-prevention.md`
2. `docs/system-context-l1.md` (this file)
3. `docs/system-context-l2.md`
4. task-specific code
5. Mini program AI Tab: also `docs/miniprogram-ai-tab.md` when touching `miniprogram/`
