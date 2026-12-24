# Harmonix (合拍AI) System Context L1 (Token-Minimized)

Purpose: ultra-compact context for agents before coding.

## Product

- Chinese name: 合拍AI / English name: **Harmonix**
- Domain: general social personal agent（兴趣 / 搭子 / 招聘 / 生意 / 共事 / 恋爱等找人）；**不是**婚恋咨询师人设
- Core path: Intro (4-step, forced on first launch) → Onboarding (agent-paced) → OnboardingReview → Matches → mutual confirm → heartbeat
- Navigation (**ha2 web**): **no bottom tabs**. Main surface = Grok-style vertical **bot list** (`projects/src/components/bot-list-home.tsx` / `HOME_BOT_CATALOG`). **Visual hierarchy**：婚恋档案 = primary/hero 行（更大头像与字重）；合拍 / 心动（有状态时）/ 经「+」添加的助手 = 「更多助手」分区下的 nested sub-bots（缩进 + 左边线 + 更小行）。Top-left user avatar → `/profile`「档案建设」（含原「我的」全部内容 + 真实性验证）；top-right search + **+**（**描述需求 → 新建自定义助手**；也可添加目录助手如理想对象）。首页 Focus strip 引导用意图委托，并可一键打开「+」。**默认可见**：婚恋档案（permanent primary）+ 合拍 + **日常生活记录**（`companion`，列表名「日常生活记录」，companion+diary）。**心动**：仅当用户确有心动/heartbeat 状态时出现；无则隐藏。**固定不可删（列表壳）**：婚恋档案、合拍、心动、日常生活记录（心动仍按状态显隐）。理想对象（画像）与其余预设（婚恋优先级 / 婚恋故事 / 吸引力提升 / 自我提高 / 关系管家 / 表达助手 / 情绪疏导）默认隐藏，经 Focus/「+」添加后可删。Custom bots persist in `localStorage` + `profile.home_bots`（对话线程 `ha2_ai_threads` mode=`custom_*`）。**注册/首登** → `/onboarding` 沉浸式婚恋档案机器人首次引导（产品介绍 + 自我发现 + 信心建立；开场「比起你的条件，我们更想知道你是谁。不如从一个你愿意聊的话题开始。」；可选择「柔和」（四个入口话题 心动与审美（默认）/过去与遗憾/未来生活/被理解的瞬间 +「我想聊别的」「暂时跳过」）或「高效」（按档案清单逐项直接提问获取信息）；完成写入 `ha2_users.profile.onboarding_v11_completed_at`，本地按用户兜底）→ 完成后进入 `/ai` 主界面；未完成直接访问 `/ai` 或 `/` 会被送回 `/onboarding`（档案页「重新体验引导」走 `/onboarding?redo=1`，`?redo=1` 可重体验）；旧 `/ai?onboard=archive` 仅作遗留兼容；之后主页只解锁合拍壳，不再按时间渐进露出陪伴/预设（红/黄点沿用 bot-status）。**档案了解进度**约 25%/50%/75%（ha2 `n/24`；spa 实质回合/24）时提示创建婚恋优先级 → 婚恋故事；75% 提示添加理想对象（画像）（`progressive-bot-tips`；不改匹配分/状态）。**合拍 bot hides while a heartbeat is active** (ha2: crush `status=mutual`); shows again after **成功结束** / **一方退出**. After both sides reach `heartbeat`, show the 心动 bot. iOS / miniprogram still use tab shells until separately aligned.
- 合拍 Tab（iOS 为准）: 合拍候选 / 已表达 / 收到的心动；推荐的人可 **申请聊天**（真实消息，不改 `pending/mutual`，不代对方回复）。照片默认不返回 URL；A¥2000三年保障包或C¥500永久会员可覆盖，否则B¥10/次解锁（已有演示支付，不是新支付商）。有照片时展示状态为「已确认无美颜，与真人一致」（产品标注，不是人脸检测）
- 合拍空/无推荐：只推荐**双向都够匹配**的人；空态说明为何空 +「符合你要求的人：有 N 个」（名单付费）+「你不符合对方」维度汇总（详情付费）；spa/ha2 web+mini 接 `empty-insight`；无数据诚实占位。LLM 不计数/排序/改状态
- 心动 tab: **only one 心动对象** at a time; empty state when none; private workspace = real bilateral chat + status strip + next-step AI draft chips + toolbox; never auto-send / impersonate peer; LLM must not score or transition matches
- Entering a second heartbeat while one is active is rejected (`只能有一个心动对象`); list APIs return at most one active heartbeat
- AI / home bots: **ha2 web**（`projects/src/app/ai`）主界面是 **Grok 式 bot 列表**（`BotListHome`；皮肤仍 `globals.css` / `DESIGN.md`）。默认只显示列表；点 AI/custom bot 进全屏对话（返回箭头回列表）。目录见 `HOME_BOT_CATALOG` + `AI_BOT_CATALOG`：`fixed` 为婚恋档案/合拍/心动/日常生活记录（档案置顶常驻）；默认列表：档案+合拍+日常生活记录（`companion`）；心动 `heartbeat_only`；理想对象（画像）`ideal_girlfriend` 与其余预设（婚恋优先级 / 婚恋故事 / 吸引力提升 / 自我提高等）`defaultOn: false`，经「+」添加（对比选择 / 文字描述沉淀偏好；上传参考图先本机预览 stub）；吸引力提升仍受 `plan_offer` 门槛；**+** = 描述需求新建（`POST /api/bots/invent`，LLM 润色失败则本地启发式）或添加目录 bot；Focus strip 可「用「+」」把意图带进 invent 表单。删除：悬停垃圾桶 / 长按。**ha2 小程序、根小程序**顶栏仍是 完善档案 | 日常生活记录（chip；未改成 Grok 列表）；虚拟男女友在陪伴里面。iOS 仍把理想对象放在自己的 chip 上；各端提升计划用同一套门槛。
  - 婚恋档案 = permanent primary bot（找人场景之一的建档，不是婚恋咨询师；列表 UI 作 Grok 式主入口）；合拍/心动/其他 bot 为 sub-bots，注册后逐渐解锁
  - **完善档案三支柱**（必须收集；UI 名「婚恋档案」）:
    1. 自我画像 — 优缺点、大致感情经历、人生故事
    2. 理想对象画像 — 外貌/性格/学历/地域等
    3. 婚恋优先级排序
  - 完善档案: onboard-chat（同页麦克风，语音一律陪聊）; Onboarding 对话页的麦克风进入沉浸式连续对话（听→答→继续听，说话可打断），不回到文字输入态。iOS 打开 Doubao realtime `VoiceChatView`；ha2 web 用 WAV ASR + 对话 + TTS；小程序用全屏连续语音页。进度只留进度条和计数。进度和正文之间不要列出切面名称，也不要介绍档案材料（三支柱）。
    - **六切面**（工作与日常 / 理想关系 / 处理矛盾 / 生活方式与价值观 / 家庭与婚姻期待 / 自我认识；= backend `TOPIC_LABELS_ZH`）仍映射三支柱，只用于计数、提示词和短暂覆盖提示，不在进度条下展示名称。ha2 web、ha2 小程序、根小程序的百分百不是 6/6：每个切面下有 4 个具体细节（共 24），一条实质回答最多记 1 个细节，进度显示 `n/24`。用户可以在未到 100% 时提前生成画像。iOS 进度条仍按服务端已覆盖切面计数，同样不列出名称。
    - 建档对话（ha2 / spa 婚恋档案）：定位 **self discovery / 自我发现**（不是婚恋咨询）。基本信息先（表单或对话里温和补齐）。之后硬顺序：首次对话「从愿意聊的地方开始」（推荐语感「比起你的条件，我们更想知道你是谁…」；展示 3–4 个可选话题 +「我想聊别的」「暂时跳过」；默认推荐入口 A 心动与审美「电影/小说/剧集人物或真人会爱上？」，也可选 B 过去与遗憾 / C 未来生活 / D 被理解的瞬间；每轮只问一个核心问题，先回应再追问；首次对话避免直接问收入/房车/父母职业）→ 合拍式场景提问（故事与瞬间，不向用户展示「传统 vs 合拍」对照）→ 其余细节。先接住对方刚说的那一句，再只问下一个还没听到的具体细节。六个切面各问一句不算问完。每次只问一个。语气是 personal 社交 agent / 自我发现同伴，禁止婚恋咨询师 framing。LLM 只提炼特质和解释，不打匹配分、不改状态。进度约 25%/50%/75% 时在进度条下（及首页）提示：婚恋优先级 → 婚恋故事；75% 提示添加理想对象（画像）
  - 日常生活记录 (`companion` id；列表名「日常生活记录」): diary-first companion chat（合拍 AI；not 婚恋咨询师）；首页默认可见且固定不可删
    - Archive incomplete (`needs_archive_collection`): companion + listening collect archive facets（找人/关系期待、相处、矛盾、生活方式、家庭/协作、自我认识；兴趣/搭子/共事/恋爱均可）；no purposeless chitchat
    - Archive complete（ha2 web + spa）: **随手记 / 聊聊今天** — 松弛日常记录：一个输入框 + 开心的事 / 不开心的事 / 随便记记；不按固定栏目问，先接住情绪再轻回应，每次最多 1 个追问；spa 走 `/companion/chat` + `agent_brief`
  - 提升计划 (chip; page title 吸引力和关系提升计划): **hidden until a gate**, then discover → **plan preview** → confirm → **tasks + progress** → coaching
    - **出现**：默认没有这个 chip。出现条件是确定性抽取，不是匹配打分。（1）用户在建档、陪伴或理想对象聊天里说到自己的缺点或想提升的点（只看用户原话；「我性格慢热 / 工作忙」、希望对象怎样、否定句如「没有缺点」不算）。（2）别人拒绝时告诉用户的理由里，有可以练习的相处方式（不太会沟通、总是打断等）。距离、年龄、时机、外貌、没感觉、性格不符、单纯「不合适」不出现。混合理由只留下能练习的那一句。出现后保持；新的合格原话可以更新焦点。
    - **内容**：计划导读、任务和教练都围着那句原话（ha2 `plan_offer.focus`；Harmonix `POST /improvement/draft` 的 `user_focus`）。按用户这次带来的需求提供练习、解释或同类帮助，不要写死一套无关文案。档案短板任务只在没有这句原话时作兜底。LLM 只抽取、解释、建议，不打分、不排序、不改 `pending → mutual → heartbeat → closed`。
    - **计划导读（why/how/benefits）**：进入提升计划主界面先展示「为何给你这份计划」（`rationale`）、「怎么执行」（`how_to_execute`）、「完成后有什么好处」（`expected_outcomes`）；可「知道了」收起，仍可展开。确认前与 coaching 阶段均可见。
    - **确认前预览**：计划内容（步骤/任务）+ 上述导读字段；`POST /improvement/draft` 生成预览，`POST /improvement/confirm` 才进入 coaching / 今日任务
    - **初始目标/任务血缘**：自我画像短板 + 吸引理想对象所需特质（确定性派生优先；LLM 可润色，不可打匹配分/改状态）
    - **今日任务**：确认后按进度确定性选出（pending→partial→blocked）；打开会话时 AI 主动注入当日简报；用户可反馈 已完成/部分完成/卡住了 + 笔记（`PATCH /improvement/tasks/{id}`）
    - `GET /improvement/session` 无 session_id 时恢复最近会话（非每次新建）；awaiting_confirm 且无预览时会自动 draft
  - 理想对象（画像）(mode key `ideal_girlfriend`): 经 Focus/「+」添加；标题可按性别细分为理想女友/男友（画像）
    - **两种模式**：① 对比选择 ② 主动文字描述；说不清时 AI 引导回对比
    - **对比素材**：长相/身材用**真实异性**样本照片（`public/ideal-portrait/{female|male}/…`，按 `users.gender` / spa `fetchViewerGender` 取反；Unsplash 可商用，见 ATTRIBUTION.md；可上传本机锚点 stub）。性格/生活步调/价值观用**文字举例选项**（无图）
    - **偏好沉淀**：`ideal_partner_portrait`（localStorage + `profile.ideal_partner_portrait` / `profile.ideal`）；LLM 只引导解释，不打分/不改状态
    - **写回婚恋档案**：理想对象画像 / 婚恋优先级 / 婚恋故事等子 bot 录完一轮后，沉淀进可读 `archive_memory`（ha2 `profile.archive_memory` + pillars；spa 另 `PATCH /user/relationship-profile`）。隔约 10s 婚恋档案 bot 主动发「我对你的了解又加深了，已经存到档案里。」（`archive-sync` + bot-status red；不是 toast）
    - iOS/Harmonix `/ideal-girlfriend` 虚拟人陪聊仍可并存；ha2/spa 主路径是画像引导，不是婚恋咨询师 framing
  - iOS AI Tab：无右上角「通话」全屏入口；composer = 输入 + 麦 + 发送；没有陪聊/倾听切换。ha2 web 与 ha2 小程序点麦克风进入沉浸式连续对话，不留在一次性录音。ha2 web 专属 AI 的文字在页面底部输入框直接打字发送，不要再弹出第二层输入框。
  - **开麦策略**：进入页面不自动开麦。点麦克风才进入沉浸式。语音一律是陪聊：安静约 0.4 秒就接话并提问，回复时可以打断，然后继续听。ha2 web 在第一句生成后就开始出声，不等整段回复和整段 TTS。不提供「倾听」（一直听到「我说完了」才回应），界面没有模式切换。Onboarding 对话页同样是沉浸式连续会话；建档里的「我说完了 · 生成画像」仍是生成画像，不是倾听模式。
  - **文字 vs 语音出声**：文字输入/发送只回文字气泡，**不要**自动 TTS。只有进入沉浸式语音模式（`spoken` / immersive）才出声。spa `/spa` 聊天本身无 TTS（已是文字-only）。
  - **ha2 web 沉浸式语音 UI**：只保留 Aura 听/说动效 + ASR/TTS 声音；不展示字幕、助手回复、状态文案、进度文字或底部提示（关闭按钮仍可点）。
  - Web/miniprogram: ASR（或 WechatSI）+ chat；iOS AI Tab inline：优先 SAUC 流式 ASR（边说边出字进用户气泡），失败再回退文件 ASR；说完一轮立刻走陪伴或建档回复
  - ha2 mini (`projects/miniprogram`) + root mini (`miniprogram/`): WechatSI 短 chunk 渐进字幕进用户气泡；用已授权真实 AppID
- **ha2 web TTS**: Doubao speakers + gender-opposite (`speakerForUserGender`: 男→维维 / 女→云舟); client keeps iOS `*_jupiter_bigtts` ids, `/api/tts` maps to HTTP `*_uranus_bigtts`; browser TTS opt-in only (`allowBrowserFallback`); **gate to immersive/spoken turns only** — never auto-speak after a typed send
- Welcome page: **deleted** (P3). Replaced by Intro Step 4 (profile form + ConsentModal).

## LLM Boundary

- LLM allowed only for:
  - trait extraction
  - explanation generation
  - chat suggestion (onboarding personal 社交 agent + companion chat)
- LLM not allowed for scoring/ranking/state transitions

## Runtime Stack

- Backend: FastAPI async (`backend/app`)
- Data: PostgreSQL + pgvector, Redis, MinIO (local/dev) or Tencent COS when `COS_SECRET_ID`/`COS_SECRET_KEY` set; presigned via `GET /verify/doc/{doc_id}/url`
- Frontend: React + TypeScript (`frontend/src`)
- iOS app: native iOS client (active client track)
- Mini Program: **default「小程序」= `projects/miniprogram/`** (ha2 Next `/ha2/api`, AppID `wx45ce1339ec73aa2b`, see `docs/ha2-miniprogram.md`); root `miniprogram/` is the Harmonix FastAPI client (same AppID possible — distinguish by `projectname` / pages). Both active alongside iOS.
- Tokyo CVM `8.216.53.29` (native, no Docker; shared with iPitch/Keel): FastAPI `127.0.0.1:18000` via `/ha/api/`; web `/ha/`; ha2 `/ha2` → `:15000`; **合拍 AI SPA** `/spa` → `:15100` (`projects/spa/`, brand 合拍 AI · personal 社交 agent, diary-first; must not overwrite ha2). Do not bind `:8000`.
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
  - `backend/app/services/onboard_chat_service.py`: agent-paced onboarding chat / personal 社交 agent (current implementation, transitional)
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

- **None.** Seeded personas 101~105 / ha2 `111@111` removed (HX-19).
- Purge leftover rows: `backend/scripts/seed_demo.py` / `docs/purge-demo-users.md`
- `demo_three_users_flow.py` retired

## Read Order for Agents

1. `docs/agent-error-prevention.md`
2. `docs/system-context-l1.md` (this file)
3. `docs/system-context-l2.md`
4. task-specific code
5. Mini program AI Tab: also `docs/miniprogram-ai-tab.md` when touching `miniprogram/`
