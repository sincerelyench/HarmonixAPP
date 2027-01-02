# Harmonix (合拍AI) System Context L1 (Token-Minimized)

Purpose: ultra-compact context for agents before coding.

## Product

- Chinese name: 合拍AI / English name: **Harmonix**
- Domain: general social personal agent（兴趣 / 搭子 / 招聘 / 生意 / 共事 / 恋爱等找人）；**不是**婚恋咨询师人设
- Core path: Intro (4-step, forced on first launch) → Onboarding (agent-paced) → OnboardingReview → Matches → mutual confirm → heartbeat
- Navigation (**ha2 web**): **no bottom tabs**. Main surface = Grok-style vertical **bot list** (`projects/src/components/bot-list-home.tsx` / `HOME_BOT_CATALOG`). **Visual hierarchy**：主 bot（`archive`，默认名字「自我发现」，用户可自定义名称；居中主小 icon，带改名入口）；其余 bot（心动（有状态时）/ 日常生活记录 / 经「+」添加的助手）平铺在下方「你新建的bot」分区（无 nested sub-bots / 无「更多助手」概念）。底部主导航两个 tab：第 1 个「bot」→ `/ai` 列表，第 2 个「合拍」→ `/match` 列表集；合拍不再作为 bot 列表项。Top-left user avatar → `/profile`「档案建设」（含原「我的」全部内容 + 真实性验证）；top-right search + **+**（**描述需求 → 新建自定义助手**；也可添加目录助手如理想对象）。**默认可见**：主 bot（permanent primary，默认名字「自我发现」）+ **日常生活记录**；合拍在底部第 2 个 tab（`companion`，列表名「日常生活记录」，companion+diary）。**心动**：仅当用户确有心动/heartbeat 状态时出现；无则隐藏。**固定不可删（列表壳）**：`archive`、心动、日常生活记录（合拍为底部 tab）（心动仍按状态显隐）。理想对象（画像）与其余预设（婚恋优先级 / 婚恋故事 / 吸引力提升 / 自我提高 / 关系管家 / 表达助手 / 情绪疏导）默认隐藏，经「+」添加后可删。Custom bots persist in `localStorage` + `profile.home_bots`（对话线程 `ha2_ai_threads` mode=`custom_*`）。**未注册访客体验（ha2 web）**：访问 `/`、`/onboarding`、`/ai` 等产品页时自动创建访客会话（`ha2_guest_session` cookie + `guest-*@guest.ha2.local` 用户），按同一沉浸式 onboarding 流程体验；页面显示「体验模式 · 注册保存」提示。注册/登录后把访客数据（profile、profile fields/events/consents、onboarding_sessions、ai_threads、memory、focus、connectors、crushes 等）合并到正式账号，冲突保留目标账号数据并删除访客行；访客不进入合拍 empty-insight 候选池和每日 proactive 调度。**注册/首登** → `/onboarding` 沉浸式「你的」机器人首次引导（产品介绍 + 自我发现 + 信心建立；开场「比起你的条件，我们更想知道你是谁。不如从一个你愿意聊的话题开始。」；可选择「柔和」（点「开始柔和」，默认从心动与审美开场；当前不显示「选个话题开始」话题芯片）或「高效」（按 8 个维度直截了当问档案，每维 4 题：个人背景 / 家庭环境 / 成长经历 / 情感经历 / 性格与沟通 / 生活方式 / 婚恋规划 / 伴侣期待；不用「心动与审美 / 过去与遗憾 / 未来生活 / 被理解的瞬间」包装）；柔和模式同样逐步覆盖婚恋档案 8 大方面与全部 V1.1 字段（入口 4 话题只作开场，不再限制后续只问该话题字段），由系统提示按未覆盖字段自然追问；当前 `/onboarding` 开场不显示「选个话题开始」话题芯片；开始自我发现前必须选择性别（男 / 女 / 其他，写入 `ha2_users.gender`）；对话显示「对话进度」；高效对话顶部显示 8 个主题芯片（个人背景 / 家庭环境 / 成长经历 / 情感经历 / 性格与沟通 / 生活方式 / 婚恋规划 / 伴侣期待）；柔和 onboarding 对话仍不恢复四个故事话题芯片。主 bot 对话仍保留话题芯片。主 bot「自我发现」对话顶部按当前「柔和 / 高效」显示话题芯片：柔和为心动与审美 / 过去与遗憾 / 未来生活 / 被理解的瞬间，并保留已有的「我想聊别的」「暂时跳过」；高效为个人背景 / 家庭环境 / 成长经历 / 情感经历 / 性格与沟通 / 生活方式 / 婚恋规划 / 伴侣期待，点主题会问该主题尚未问过的直问题。高效开场介绍这 8 个方面，不推荐心动与审美或其他故事话题；柔和开场仍邀请从愿意聊的话题开始。主 bot 手机网页用一行紧凑横滑芯片，键盘打开时收起，不恢复挡住对话的多行芯片。开场选话题当前先隐藏；聊天模式「柔和 / 高效」在开场、onboarding 对话和主 bot「自我发现」对话中都可随时切换，选择按用户会话记住；「先到这里，进入合拍」始终可用（onboarding 不显示「暂时跳过」「先逛逛」按钮）；对话中可点「重新开始」清空本轮对话并回到开场重新选择方式（确认后执行，换新 session）；退出时把当前对话同步到主 bot archive 线程；完成写入 `ha2_users.profile.onboarding_v11_completed_at`，本地按用户兜底）→ 完成后进入 `/ai?mode=archive` 直接打开主 bot「自我发现」对话并继续 onboarding 对话内容（不先展开 bot 列表）；访客注册/登录合并后也回 `/ai?mode=archive` 继续同一话题；未完成/未聊够时进入主 bot 仍显示 `n/24` 进度；主 bot 顶部按柔和/高效显示话题芯片（手机一行紧凑横滑）；未完成直接访问 `/ai` 或 `/` 会被送回 `/onboarding`（档案页「重新体验引导」走 `/onboarding?redo=1`，`?redo=1` 可重体验）；旧 `/ai?onboard=archive` 仅作遗留兼容；之后主页只解锁合拍壳，不再按时间渐进露出陪伴/预设（红/黄点沿用 bot-status）。**档案了解进度**约 25%/50%/75%（ha2 `n/24`；spa 实质回合/24）时提示创建婚恋优先级 → 婚恋故事；75% 提示添加理想对象（画像）（`progressive-bot-tips`；不改匹配分/状态）。**合拍 bot hides while a heartbeat is active** (ha2: crush `status=mutual`); shows again after **成功结束** / **一方退出**. After both sides reach `heartbeat`, show the 心动 bot. iOS / miniprogram still use tab shells until separately aligned.
- 合拍 Tab（iOS 为准）: 合拍候选 / 已表达 / 收到的心动；推荐的人可 **申请聊天**（真实消息，不改 `pending/mutual`，不代对方回复）。照片默认不返回 URL；A¥2000三年保障包或C¥500永久会员可覆盖，否则B¥10/次解锁（已有演示支付，不是新支付商）。有照片时展示状态为「已确认无美颜，与真人一致」（产品标注，不是人脸检测）
- 合拍空/无推荐：只推荐**双向都够匹配**的人；空态说明单方匹配分高但双向未命中 +「单方符合你要求的人：有 N 个」，原因可点击展开查看（`empty-insight`：`fits_you_count` + 反向 gap 汇总，不返回名单）；入口「调整我的要求条件」与「提升自己」；spa/ha2 web+mini 接 `empty-insight`；无数据诚实占位。LLM 不计数/排序/改状态
- 心动 tab: **only one 心动对象** at a time; empty state when none; private workspace = real bilateral chat + status strip + next-step AI draft chips + toolbox; never auto-send / impersonate peer; LLM must not score or transition matches
- Entering a second heartbeat while one is active is rejected (`只能有一个心动对象`); list APIs return at most one active heartbeat
- AI / home bots: **ha2 web**（`projects/src/app/ai`）主界面是 **Grok 式 bot 列表**（`BotListHome`；皮肤仍 `globals.css` / `DESIGN.md`）。默认只显示列表；点 AI/custom bot 进全屏对话（返回箭头回列表）。目录见 `HOME_BOT_CATALOG` + `AI_BOT_CATALOG`：`fixed` 为你的(`archive`)/合拍/心动/日常生活记录（你的居中常驻）；默认列表：你的+合拍+日常生活记录（`companion`）；心动 `heartbeat_only`；理想对象（画像）`ideal_girlfriend` 与其余预设（婚恋优先级 / 婚恋故事 / 吸引力提升 / 自我提高等）`defaultOn: false`，经「+」添加（对比选择 / 文字描述沉淀偏好；上传参考图先本机预览 stub）；吸引力提升仍受 `plan_offer` 门槛；**+** = 描述需求新建（`POST /api/bots/invent`，LLM 润色失败则本地启发式）或添加目录 bot；删除：悬停垃圾桶 / 长按。**ha2 小程序、根小程序**顶栏仍是 完善档案 | 日常生活记录（chip；未改成 Grok 列表）；虚拟男女友在陪伴里面。iOS 仍把理想对象放在自己的 chip 上；各端提升计划用同一套门槛。
  - 主 bot（`archive`，默认名字「自我发现」、可自定义）= permanent primary bot（找人场景之一的建档，不是婚恋咨询师；列表 UI 居中主小 icon）；其余 bot 平铺在下方「你新建的bot」；合拍为底部第 2 个 tab（`/match` 列表集）
  - **完善档案三支柱**（必须收集；UI 名「婚恋档案」）:
    1. 自我画像 — 优缺点、大致感情经历、人生故事
    2. 理想对象画像 — 外貌/性格/学历/地域等
    3. 婚恋优先级排序
  - 完善档案: onboard-chat（同页麦克风，语音一律陪聊）; Onboarding 对话页的麦克风进入沉浸式连续对话（听→答→继续听，说话可打断），不回到文字输入态。iOS 打开 Doubao realtime `VoiceChatView`；ha2 web 用 WAV ASR + 对话 + TTS；小程序用全屏连续语音页。进度只留进度条和计数。进度和正文之间不要列出切面名称，也不要介绍档案材料（三支柱）。
    - **六切面**（工作与日常 / 理想关系 / 处理矛盾 / 生活方式与价值观 / 家庭与婚姻期待 / 自我认识；= backend `TOPIC_LABELS_ZH`）仍映射三支柱，只用于计数、提示词和短暂覆盖提示，不在进度条下展示名称。ha2 web、ha2 小程序、根小程序的百分百不是 6/6：每个切面下有 4 个具体细节（共 24），一条不少于 2 字且不是嗯/好的这类应答的用户回答最多记 1 个细节，进度显示 `n/24`。手机输入时进度条保持可见。每轮建档回答写入 `ha2_memory_items`。用户可以在未到 100% 时提前生成画像。iOS 进度条仍按服务端已覆盖切面计数，同样不列出名称。
    - 建档对话（ha2 / spa 婚恋档案）：定位 **self discovery / 自我发现**（不是婚恋咨询）。基本信息先（表单或对话里温和补齐）。之后硬顺序：首次对话「从愿意聊的地方开始」（推荐语感「比起你的条件，我们更想知道你是谁…」；展示 3–4 个可选话题 +「我想聊别的」「暂时跳过」；默认推荐入口 A 心动与审美「电影/小说/剧集人物或真人会爱上？」，也可选 B 过去与遗憾 / C 未来生活 / D 被理解的瞬间；每轮只问一个核心问题，先回应再追问；首次对话避免直接问收入/房车/父母职业）→ 合拍式场景提问（故事与瞬间，不向用户展示「传统 vs 合拍」对照）→ 其余细节。先接住对方刚说的那一句，再只问下一个还没听到的具体细节。六个切面各问一句不算问完。每次只问一个。语气是 personal 社交 agent / 自我发现同伴，禁止婚恋咨询师 framing。LLM 只提炼特质和解释，不打匹配分、不改状态。进度约 25%/50%/75% 时在进度条下（及首页）提示：婚恋优先级 → 婚恋故事；75% 提示添加理想对象（画像）
  - 日常生活记录 (`companion` id；列表名「日常生活记录」): diary-first companion chat（合拍 AI；not 婚恋咨询师）；首页默认可见且固定不可删
    - Archive incomplete (`needs_archive_collection`): companion + listening collect archive facets（找人/关系期待、相处、矛盾、生活方式、家庭/协作、自我认识；兴趣/搭子/共事/恋爱均可）；no purposeless chitchat
    - Archive complete（ha2 web + spa）: **随手记 / 聊聊今天** — 松弛日常记录：一个输入框 + 开心的事 / 不开心的事 / 随便记记；不按固定栏目问，先接住情绪再轻回应，每次最多 1 个追问；spa 走 `/companion/chat` + `agent_brief`
    - **Today 每日简报（ha2 web）**：进入陪伴页顶部展示 Today 卡片（`components/today-brief-card.tsx`，数据 `GET /api/today/brief`，`?refresh=1` 手动刷新）。天气与本地新闻只使用**用户自己选择的城市**（`ha2_users.profile.city`，即 `profile.city` / onboarding 选择的城市；卡片可「更改城市」，或经「授权定位」由浏览器定位坐标 → `POST /api/today/location` 服务端反查中文城市名并写回 `profile.city` 与 `profile.geo`，同时清除当日缓存；没有城市时明确提示选择城市，不默认任何城市）。本地新闻按 `profile.city` 搜索 Google News RSS，并用 `ha2_user_profile_fields`（hobbies / weekend_routine / ideal_life 等兴趣相关字段）与 `profile.hobbies/interests` 确定性提取 `preferenceKeywords`，优先拉取 `城市 + 喜好关键词` 的新闻并标注 `matchedPreference`（最多 4 条，喜好相关优先）。其余确定性输入：最近消息（`ha2_ai_threads` 最近 6 线程的用户原话）、当天天气（open-meteo）、全局 Focus。**授权与隐私**：卡片「授权」面板由用户控制 位置（浏览器定位权限，天气/本地新闻）、通知（`Notification` 权限，开启后每天打开合拍时提醒当日 Today）、最近消息（关掉后服务端不读取 `ha2_ai_threads`）、兴趣喜好（关掉后不读取兴趣字段/不按喜好筛新闻）、日历、联系人、通话记录、闹钟、短信阅读、运动健康、相册、本地文件、应用使用时长（各项用于后续每日规划、近况理解与手机数据画像；网页端仅记录授权到 `profile.today_permissions`，实际读取需在小程序/原生端授权后生效）；默认最近消息/兴趣开，其余关。LLM 只润色 summary / 建议 / 今日任务文案，任何来源失败或 LLM 失败都回退确定性兜底。卡片给出 **社交 / 穿搭 / 其他** 三类当天建议与「今天推荐做的一件事」，可点「聊聊」把建议发到陪伴对话。默认展开约占半屏（`max-height: 50dvh`，内滚）：紧凑展示天气/摘要/Focus/三类建议标题/今日任务；建议正文、新闻、最近消息经「详情」展开，授权面板仍可打开。结果按 `(user_id,date_key)` 缓存在 `ha2_daily_briefs`。同一简报（天气、新闻、兴趣、最近消息、建议、Focus）随对话注入 companion 系统提示（`buildCompanionSystemPrompt`），LLM 不得编造输入里没有的天气/新闻/经历，不打分、不改匹配状态。
    - **每日主动消息（Today 主动到达，ha2 web）**：`lib/today-proactive.ts` 在服务端按天生成 companion 主动消息（`composeTodayProactiveMessage` 确定性拼接 Today 简报的问候、summary、Focus、最多 3 条建议与今日任务，不新造信息），07:00 Asia/Shanghai 后为有 `profile.city` 的用户每人每天一次写入 `ha2_proactive_messages`（主键 `(user_id, date_key, bot_id='companion')` 去重，`kind='today'`，`seen_at` 记已读），同时把该 assistant 消息追加到 `ha2_ai_threads` 的 companion 线程（保留最近 200 条）。调度：`src/server.ts` 在 PROD 启动 8 秒后及每 10 分钟向本机 `POST /api/today/proactive/dispatch`（校验 `Host` 与（如有）`x-forwarded-host` 均为本机回环地址 + `x-ha2-internal` = `HA2_INTERNAL_TOKEN`，默认 `ha2-local-cron`；支持 `?force=1`）。`GET /api/today/proactive` 返回当天消息（date/content/seen/createdAt），`POST /api/today/proactive` 标记已读。前端 `ai/page.tsx` 在历史加载后及每 5 分钟/页面恢复可见时拉取并注入 companion 线程（去重），未读时 `pushBotProactive` 设置 companion 红点/预览（按日期去重），已授权通知且浏览器允许时每天弹一次 `Notification(「合拍 Today 来消息了」)`；用户打开 companion 对话时 POST 已读并清除红点。LLM 边界不变：内容来自确定性 Today 简报（简报内 LLM 仅润色文案），不打分、不排序、不改匹配状态。
    - **每日档案主动提问（自我发现，ha2 web）**：当婚恋档案仍不足够（`archive` 线程按 24 个细节探测 `archiveDepthFromMessages` < 24，且 V1.1 画像字段已确认/跳过/不适用数 < 100 个必需字段）时，`lib/archive-proactive.ts` 每天 07:00 Asia/Shanghai 后由服务端「自我发现」主 bot 主动发一条短消息（自我发现细节 n/24、档案已确认字段数、还可以聊的未覆盖主题、下一题；不包含新闻、短信、Today 简报或设置/全局 Focus 等内容），写入 `ha2_proactive_messages`（`bot_id='archive'`，`kind='archive_question'`）并追加到 `ha2_ai_threads` 的 archive 线程；档案已足够时写 `kind='archive_done'` 空内容标记跳过（不发消息、次日再判断）。`POST /api/today/proactive/dispatch` 同时调度 companion Today 与 archive 提问（返回含 `archive` 统计）；`GET/POST /api/today/proactive?bot_id=archive|companion` 分别读取 / 标记已读。前端 `ai/page.tsx` 在历史加载后及每 5 分钟/恢复可见时轮询两条消息，未读时分别给 companion / archive 设置红点与预览（按日期去重），授权通知后每天各弹一次浏览器通知（「合拍 Today 来消息了」/「自我发现来消息了」）；打开对应 bot 对话时 POST 已读并清红点。LLM 边界：提问来自确定性清单/字段，不新造信息、不打分、不排序、不改匹配状态。
    - **手机数据个人画像（iOS 原生 / FastAPI）**：iOS「我的 → 手机数据画像」(`ios/harmonix/harmonix/DeviceProfileView.swift`) 逐项授权后采集日历（EventKit：事件数/忙碌天数/标题样本）、通讯录（Contacts：联系人总数 + 经同意读取“我的名片”姓名住址）、相册（PhotoKit：照片/视频数、时间范围、地点摘要）、本地文件（UIDocumentPicker 用户主动选择的文件数量/类型/文件名样本），并支持手动记录各 App 使用时长；姓名/住址可编辑确认，画像可重新生成或一键删除。`PUT /ha/api/v1/user/device-profile` 只接收逐项 consent + 聚合摘要，服务端 `device_profile_service` 确定性写成 2000+ 字中文画像（含姓名、住址、各 App 使用时长列表与数据边界说明），存 `user_device_profiles`（`GET`/`DELETE` 同路径）；不保存短信原文、联系人明细、照片或文件内容，不做评分/排序/状态流转。平台限制：iOS 无短信读取 API，App 使用时长需 FamilyControls 特殊授权与设备活动扩展；Android 需独立工程与运行时权限/`PACKAGE_USAGE_STATS` 特殊授权（接入规范见 `docs/device-profile-portrait.md`）。
    - **连接器与两条记忆路径（ha2 web）**：设置页「连接器与记忆」（`components/connector-panel.tsx`）展示国内版连接器目录（飞书 / 钉钉 / 腾讯文档 / 邮箱）与国际版（Google / Notion / GitHub），每个连接器拆分为独立 scope（`lib/connectors.ts` 的 `CONNECTOR_CATALOG`），支持版本切换、逐范围授权/拒绝/撤回。**渐进式授权**：初始全部 `not_requested`；`ai/page.tsx` 的 `sendMessage` 把用户原话交给 `POST /api/connectors/request`，服务端 `detectConnectorNeed` 仅在消息确实需要某范围时创建 `pending` 请求，聊天输入框上方弹出按需授权卡（允许该范围 / 暂不允许）；拒绝/撤回后不重复打扰。**两条记忆路径**统一存 `ha2_memory_items`：① 连接器授权后经内部 `POST /api/connectors/sync`（需 `x-ha2-internal` + 该范围 `granted` + 服务端 OAuth 凭证齐全）写入 `source='connector'` 摘要；撤销范围授权会同步清理该范围连接器记忆；② 日常对话由 `rememberConversationItems` 确定性抽取用户第一人称明确的偏好/关注点/近况（`extractConversationMemories`，排除疑问与敏感信息）写 `source='conversation'`；另可手动补充 `source='manual'`。发送消息前 `fetchMemoryBrief()` 把确定性记忆摘要注入系统提示，明确「记忆只影响方案与措辞，不产生行动授权；未授权范围不得读取或编造」。**现实约束**：仓库未配置任何连接器 OAuth 凭证（飞书/钉钉/腾讯文档/邮箱/Google/Notion/GitHub 的 client id/secret 均未设置），因此当前只记录用户授权选择并在界面诚实标注「未配置 OAuth」，不会读取或同步任何真实数据，也不伪造已连接状态；`/api/connectors/sync` 未配置时返回 503。数据结构：`ha2_connector_settings`、`ha2_connector_scopes`、`ha2_memory_items`（见 `docs/connectors-and-memory.md`）。
    - **全局 Focus（跨 bot）**：任何 bot（onboarding、主 bot、陪伴、提升计划、理想对象、自定义 `custom_*` 等）在用户发送消息时确定性抽取目标（`lib/global-focus.ts` 的 `extractDeterministicGoal`：复用提升/短板原话抽取 + 明确目标句如「今年想…」「我要开始…」，排除疑问/否定）；命中即成为全局 Focus：写本地 `ha2_global_focus_v1:<userId>`、upsert 本地 Personal Agent Focus（`enrichAgentBrief` 已把它注入所有 bot 系统提示）、`PUT /api/global-focus` 存服务端 `ha2_global_focus`。`GET /api/global-focus` 供跨端/跨设备同步。Today 简报会围绕全局 Focus 生成当天小任务；无 Focus 时给轻松可执行的小任务。全程只做确定性抽取与展示，LLM 只可润色/给建议，绝不打分、排序或改 `pending → mutual → heartbeat → closed`。
  - 提升计划 (chip; page title 吸引力和关系提升计划): **hidden until a gate**, then discover → **plan preview** → confirm → **tasks + progress** → coaching
    - **出现**：默认没有这个 chip。出现条件是确定性抽取，不是匹配打分。（1）用户在建档、陪伴或理想对象聊天里说到自己的缺点或想提升的点（只看用户原话；「我性格慢热 / 工作忙」、希望对象怎样、否定句如「没有缺点」不算）。（2）别人拒绝时告诉用户的理由里，有可以练习的相处方式（不太会沟通、总是打断等）。距离、年龄、时机、外貌、没感觉、性格不符、单纯「不合适」不出现。混合理由只留下能练习的那一句。出现后保持；新的合格原话可以更新焦点。
    - **内容**：计划导读、任务和教练都围着那句原话（ha2 `plan_offer.focus`；Harmonix `POST /improvement/draft` 的 `user_focus`）。按用户这次带来的需求提供练习、解释或同类帮助，不要写死一套无关文案。档案短板任务只在没有这句原话时作兜底。LLM 只抽取、解释、建议，不打分、不排序、不改 `pending → mutual → heartbeat → closed`。
    - **计划导读（why/how/benefits）**：进入提升计划主界面先展示「为何给你这份计划」（`rationale`）、「怎么执行」（`how_to_execute`）、「完成后有什么好处」（`expected_outcomes`）；可「知道了」收起，仍可展开。确认前与 coaching 阶段均可见。
    - **确认前预览**：计划内容（步骤/任务）+ 上述导读字段；`POST /improvement/draft` 生成预览，`POST /improvement/confirm` 才进入 coaching / 今日任务
    - **初始目标/任务血缘**：自我画像短板 + 吸引理想对象所需特质（确定性派生优先；LLM 可润色，不可打匹配分/改状态）
    - **今日任务**：确认后按进度确定性选出（pending→partial→blocked）；打开会话时 AI 主动注入当日简报；用户可反馈 已完成/部分完成/卡住了 + 笔记（`PATCH /improvement/tasks/{id}`）
    - `GET /improvement/session` 无 session_id 时恢复最近会话（非每次新建）；awaiting_confirm 且无预览时会自动 draft
  - 理想对象（画像）(mode key `ideal_girlfriend`): 经「+」添加；标题可按性别细分为理想女友/男友（画像）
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
