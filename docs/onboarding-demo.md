# Harmonix Onboarding Demo Guide (合拍AI Flow)

This guide is the single source for running a high-quality onboarding demo in Harmonix (合拍AI). It covers the revised flow per PM doc (合拍AI.pdf), live demo steps, and copy-paste answers for 15 demo personas.

## 1) Architecture at a glance

Harmonix onboarding and matching follow a strict split:

- LLM responsibilities:
  - Generate personalized opening message from user profile (`GET /api/v1/user/onboard-session`)
  - Real-time agent-paced chat response per turn (`POST /api/v1/user/onboard-chat` → SSE)
  - Topic coverage detection after each turn (2 秒软超时旁路，不阻塞主 SSE)
  - Steering evaluation every 10 turns (internal only, not shown to user)
  - Extract structured traits from full session history (`/api/v1/user/onboard`)
  - Generate explanations/suggestions (non-decision outputs)
  - Conversation shape: open with one simple question (近况 / 普通的一天). After that, keep both ways: invite one story at a time (人生经历, 需要什么, 怎么说话) or ask one direct question that fills an uncovered facet. Do not drop direct questions, and do not dump a full personality questionnaire in one turn. Traits are inferred from stories and direct answers.
- Deterministic responsibilities:
  - Candidate recall, score calculation, ranking
  - Match status transitions (`pending -> mutual -> heartbeat`)
  - `can_extract` gate: covered_topics >= 4 OR message_count >= 8 (rule-based, not LLM)
- Data path:
  - `onboard_session:{user_id}` Redis key (TTL 24h) — live chat history, covered topics, phase
  - onboarding prompt 版本升级时，旧 session 会自动失效并重新生成开场，避免继续沿用过时的建档引导
  - `user_traits` stores trait output after extraction
  - `user_embeddings` stores vectorized trait summary
  - `matches` stores score and status
  - Redis caches read-heavy payloads (`traits:*`, `embedding:*`, `matches:*`)

Important: onboarding trait extraction is real AI-only in runtime flow. If AI is temporarily unavailable, API returns `503 USER_ONBOARD_AI_UNAVAILABLE`. Extraction can take 30–90s; nginx `/ha/api/` `proxy_read_timeout` and the iOS extract request timeout must stay ≥ 120s, otherwise the client shows "服务暂时不可用" while the backend may still succeed.

Tokyo CVM demo URLs: web `http://8.216.53.29/ha/`；API `http://8.216.53.29/ha/api/v1`（header 101–105 / `wx_login` code）。ha2：`http://8.216.53.29/ha2`（`111@111` / `111111`）。

## 1.1) Live Chat Session Protocol

```
Frontend mount  →  GET /user/onboard-session
                   ← { session_id, opening_message (LLM), covered_topics, can_extract, phase }

User sends msg  →  POST /user/onboard-chat { message, session_id }
                   ← SSE stream:
                       data: {"type": "delta", "text": "今天"}    (multiple, streaming text)
                       data: {"type": "meta", "covered_topics": [...], "can_extract": false,
                              "phase": "exploration", "message_count": 3,
                              "insights": [{"topic": "work_identity",
                                "dimension": "工作与日常",
                                "text": "你目前的工作节奏比较紧凑"}]}
                       data: {"type": "done"}

Extract button  →  POST /user/onboard { chat_history: "(placeholder)" }
                   ← backend loads Redis session history → LLM extraction → traits
                   ← session deleted from Redis after successful extraction
```

`meta` 是当前已持久化快照。旁路 insight 可能在本轮 `done` 之后完成，因此最新卡片可在下一轮
`meta` 或重新请求 `GET /user/onboard-session` 时出现；超时/失败不会生成假卡片。

Topic domains (6 total):
`work_identity` | `relationship_vision` | `conflict_approach` | `lifestyle_values` | `family_timeline` | `self_awareness`

Phase transitions: `rapport` (0–3 msgs, simple question first; a direct facet question is also allowed) → `exploration` (4–10, covered<4; stories or direct questions) → `deepening` (11–20 or covered≥4) → `closing`

Prompt version `story_and_direct_v4`: older onboard sessions are dropped so the opening is regenerated. The LLM still does not score matches or change `pending → mutual → heartbeat → closed`.

Steering check (every 10 turns): backend evaluates off_track_score + quality_score, injects
steering_instruction into next system prompt. Completely internal — user never sees it.

## 2) Current UI flow (P3 — as of Week 4)

```
App launch
  → IntroGate checks localStorage["harmonix_intro_seen"]
      Not set → /intro (forced, no skip)
      Set     → web then reconciles against server `users.onboarding_stage`:
                onboarding not complete → /onboarding
                onboarding complete     → DiscoverPage (AI tab)

/intro — 4-step Intro (NO skip buttons):
  Steps 1–3: philosophy slides (婚恋痛点 / 预期管理 / 承诺陪伴)
  Step 4: profile form (昵称 required, 年龄/性别 optional)
    → "开始我的故事 →" → ConsentModal（分级隐私同意）
        → confirm → writes harmonix_intro_seen=1 → /onboarding

/onboarding (agent-paced, open-ended):
  - Guidance banner at top (welcome can explain the six facets)
  - No permanent six-dimension checklist during chat; when a facet newly covers, show a transient tip「对你的「某方面」了解增加了」
  - AI 先问一件简单的事。之后可以邀请讲故事（人生经历、需要什么、怎么说话），也可以直接问一个切面把档案补齐。每次只问一个。**ha2 / spa 婚恋档案**：基本信息之后先问难忘/刻骨铭心感情经历并简短讲故事，再问生活习惯与其他细节（`ARCHIVE_PROBES` 顺序）
  - Each AI reply streams in real-time (SSE)
  - 每轮结束后展示真实话题覆盖进度和最多 2 条增量认知卡片；卡片仅复述用户明确表达的信息，不参与提炼门槛或匹配计算
  - 文字对话与语音实时字幕均展示隐私提示，明确内容仅用户与 AI 可见
  - Nudge chips (max 2) after each user message
  - AI 主动提问和底部推荐题都必须围绕建档 6 个主题展开，不能滑向泛闲聊
- Web / mini program now align with iOS on the onboarding state machine:
  - same 6 `covered_topics` keys (`work_identity` / `relationship_vision` / `conflict_approach` / `lifestyle_values` / `family_timeline` / `self_awareness`)
  - same session-resume behavior from `/user/onboard-session` history
  - same staged extraction feedback (`收集对话` → `提炼特质` → `准备匹配`) and retry-friendly failure copy
- iOS supports a dedicated voice-call icon entry; voice starts with one AI-led opening, then shifts to natural companion-style chat while backend extraction continues
- Realtime bootstrap/连接失败时，iOS 会明确提供“重试实时语音”和“切换到分段语音”；分段模式为录音后转写 + AI 文字回复，不显示伪实时字幕
  - [跳过] always available → back to Discover
  - iOS: 在“会话历史”点击“清空全部历史”后，会同步清掉聊天历史、人格画像、embedding 和记忆，并重新进入 `/onboarding`，但不会重新走 `/intro`
  - Extract button appears: covered_topics >= 4 OR message_count >= 8
  - ha2 (`projects/` web + mini) and root `miniprogram/` onboarding + AI archive: progress starts at **0% / 0/24** detail probes (user text only). The bar and count stay; facet names and the three-pillar intro are not shown under the bar. 「我说完了 · 生成画像」stays disabled until local `can_extract` (all 6 facets, or ≥4 topics with ≥4 user turns, or ≥8 user messages) with copy「再聊几轮后可生成画像（细节 n/24）」. 100% needs all 24 probes; generating earlier stays allowed.
  - On successful extraction → /onboarding-review

/onboarding-review (提炼-确认-可编辑):
  3 narrative chapters: 我理解的你 / 你期待怎样的关系 / 接下来可以做什么
  "基本准确" → 保存并进入主页
  "我要修改" → 开启标签编辑/删除，保存后写回 relationship-profile

DiscoverPage (AI tab, after intro seen):
  - Gradient hero greeting
  - Fake input bar → tapping opens fullscreen companion chat overlay
  - 3 topic cards (from GET /ai/discover-topics) → each tappable, opens chat with topic pre-filled
  - Session history panel (right-slide)
  - Quick-jump buttons: 建立AI档案 → /onboarding | 查看合拍对象 → /matches
```

导航结构（临时 4-tab）:
- 专属AI | 合拍 | 心动 | 我的（进入心动后隐藏合拍；结束后恢复）
- 双方确认至 heartbeat 后跳转心动 tab；无 heartbeat 时心动为空态

合拍页子tab（对齐 iOS）:
- "合拍候选"：匹配列表（信息卡 + 照片锁 + 确认感兴趣 / 反馈）；确定性评分
- "已表达"：我已确认、等待对方回应（`GET /api/v1/match/expressed-interests`）
- "收到的心动"：对方先确认感兴趣（`GET /api/v1/match/received-interests`）
- 套餐演示支付：A 三年保障包 ¥2000 / B 按次 ¥10 / C 永久会员 ¥500

我的页新增（P1）:
- 真实性资料管理分组（已提交 / 待补充），文字档案已验证，照片/虚拟形象可上传

Decision 页改进（P1）:
- mutual 状态显示"对方已回应心动"绿色横幅
- 心动按钮在 mutual 状态显示"确认心动，开始专属旅程"
- 未满足条件时 hint 以 · 分隔多条原因

当前 iOS / 小程序 / ha 心动页说明:
- PDF 目标：双方确认进入心动后进入「心动」私人空间（现临时为独立 Tab），核心是 **对话 + 状态更新 + 任务建议**，AI 全程辅助表达与撮合（工具箱）
- 产品实现：双边真实聊天 + AI sidecar 草稿（不自动发送、不冒充对方）；「下一步」芯片按本地消息状态确定性派生，只触发 AI 草稿 intent，**不改** `pending→mutual→heartbeat→closed`
- iOS `RelationshipChatView`、根小程序 `pages/chat`、ha `ChatPage` 均走 heartbeat API：
  - `GET /heartbeat/matches`
  - `GET|POST /heartbeat/{match_id}/messages`
  - `POST /heartbeat/{match_id}/ai-suggestions`（开场白/回复/冷场急救/约会建议/关系推进）
- 4-tab：无进行中的心动时合拍与心动都在；有 `heartbeat` 时隐藏合拍并进入心动工作台；成功结束或一方退出后合拍恢复
- Demo：登录 **103** 或 **104** 可直接看到已 seed 的一位心动对象与示例私聊
- PDF 工具箱映射：恋爱全案管家→约会建议；挽回/急救→冷场急救；情感资产保险箱仍为缺口（无独立记忆库 API）
- ha2（`projects/`）心动 Tab 仍走本地 `/api/crush*`，不接 Harmonix heartbeat（见 `docs/ha2-miniprogram.md`）

## 2.1) P2 UI additions (Week 3) — superseded in Discover tab by P3

Note: the Discover tab P2 layout (婚恋进度卡 / 今日一题 / AI陪伴入口 / 情绪疏导卡) was **replaced** in P3 by the companion chat overlay + topic cards design. The P2 backend endpoints (`/ai/daily-question`, `/ai/daily-question/answer`) still exist but are no longer surfaced in the Discover UI.

- `/intro` 哲学欢迎页 was a lightweight pre-Onboarding page in P2; in P3 it was rebuilt as the 4-step forced Intro gate (replaces Welcome entirely).
- Onboarding improvements (still active):
  - 顶部引导横幅："AI 会根据你的回答，智能理解你的性格与期望…"
  - Nudge chips（最多2个）：基于 `covered_topics` 差距动态计算；点击自动发送
  - 语音输入：React `/ha/onboarding` 用 AudioContext 录 WAV → `POST /api/v1/ai/speech-to-text`（豆包 file ASR）；失败时回退 Web Speech API，并 toast 提示。勿再上传 Chrome webm 冒充 `ogg_opus`（会 503 audio convert failed 且前端曾静默）
  - Web toast 必须挂在 390px 手机壳内部（`absolute`），不要用 viewport `fixed`；否则桌面预览时 toast 出现在手机框外，语音失败会被误认为「点击无反应」。未登录时麦克风点击也必须 error toast + 按钮抖动，禁止静默 return
- 合拍 tab 改进（still active）：
  - AI 语境横幅（候选列表顶部）
  - 每张 match 卡片底部增加"告诉 AI 我的想法"反馈按钮 → 底部弹窗（8个预设 tag + 自由文本）
- 心动 tab 改进（still active）：
  - 顶部 matchmaker 引导卡
  - 未满足心动条件时按钮文案改为："继续深入了解，心动条件尚未满足"
  - 底部 AI 入口按钮 → 跳转 AI tab

## 3) How to run the demo

### 3.1 Start services

```bash
make up
make backend-install
make frontend-install
make backend-seed
make frontend-dev
```

Open `http://localhost:5173`.

#### Seed what you get (合拍 / 心动 test data)

`make backend-seed` (or `python backend/scripts/seed_demo.py`) inserts users **101–115** with traits + embeddings + all pairwise match scores. It also pre-sets interest states (deterministic flags only; no LLM scoring):

| Login as | 合拍候选 | 已表达 | 收到的心动 | 其他 |
|----------|----------|--------|------------|------|
| **101** 苏菲亚 | 多位异性候选人（pending） | 109 等待回应 | 102 / 104 / 113 | **111** 已是 `mutual`（Decision 绿横幅，可继续点 heartbeat） |
| **103** 或 **104** | — | — | — | 两人已是 `heartbeat`（导航切到「心动」tab，有示例私聊） |

Login contract (demo allowlist): `POST /auth/wx_login` with `code: "101"` … `"115"` (or `demo_101`) issues a JWT for that seeded user. Works even when `WECHAT_*` is set if `APP_ENV!=production` **or** `ALLOW_DEMO_LOGIN=true` (prod compose sets the flag). Random/non-allowlisted codes still go through real WeChat jscode2session. Frontend header quick buttons and iOS Debug「设置 → Demo 快速切换」use this. `/ha` web has **no** email/password — that is ha2 (`/ha2`).

**Production re-seed** (only wipes users 101–115; other accounts kept; colliding openids renamed to `legacy_*`):

```bash
# from laptop, after pulling latest seed_demo.py
scp backend/scripts/seed_demo.py ubuntu@124.156.175.113:/tmp/seed_demo.py
ssh ubuntu@124.156.175.113 '
  sudo docker cp /tmp/seed_demo.py harmonix-backend:/tmp/seed_demo.py &&
  sudo docker exec -e DATABASE_URL=postgresql://harmonix:harmonix@postgres:5432/harmonix \
    harmonix-backend python /tmp/seed_demo.py &&
  sudo docker exec harmonix-redis redis-cli KEYS "matches:*" | xargs -r sudo docker exec -i harmonix-redis redis-cli DEL
'
```

### 3.2 Demo modes

- **Recommended preparation for major presentations:**
  - **1. Reset NPCs:** Run `make backend-seed` to reset the 15 NPCs in the database (includes crush / mutual / heartbeat fixtures above).
  - **2. Clear Storage:** Click "Compile/Reload" (编译) in WeChat DevTools to clear the local storage and start as a completely fresh user.
  - *Why?* This sequence ensures the best experience for showing off the dynamic matching without leftover state.
- Manual UI demo (general usage):
  - Use header quick users `101~105` (web) or iOS Debug settings persona switcher
  - Seeded 101 already has candidates + 收到的心动 — open 合拍 tab without manually confirming first
  - Or: onboarding from scratch via Intro → Onboarding → Matches
  - Confirm interest from both sides (or use pre-seeded mutual 101↔111), then complete heartbeat
  - Switch to 103/104 to demo the 心动 tab with an existing heartbeat
- Scripted API demo:
  - Requires AI service to be available first (check header status indicator shows "AI可用")
  - `source .venv/bin/activate && python backend/scripts/demo_three_users_flow.py`
  - This script runs all 15 users (101~115) through onboarding and finalizes one heartbeat pair
  - Note: file is named `demo_three_users_flow.py` for historical reasons but covers all 15 demo users

### 3.3 UI walkthrough (manual)

1. Open `http://localhost:5173` — `IntroGate` detects missing `harmonix_intro_seen` flag, redirects to `/intro`.
2. Step through the 4 Intro slides (no skip). On Step 4, fill in nickname (e.g. 苏菲亚), age (28), gender (女).
3. Tap "开始我的故事 →" — `ConsentModal` appears. Choose privacy tiers and confirm.
4. App writes `harmonix_intro_seen=1` to localStorage, navigates to `/onboarding`.
5. AI generates a personalized opening message (LLM call, ~1–2s).
6. Chat naturally — each AI reply streams in real-time word by word. Nudge chips appear after each turn.
7. Continue until extract button appears (≥4 topics covered OR ≥8 messages sent).
8. Click "✨ 提炼我的特质，开始匹配". Review card appears — edit/delete any tags, then confirm → Matches.
9. Repeat for the other 14 users (`102` to `115`) (can use seed data shortcut; or clear localStorage to re-run Intro).
10. Go to Matches for user `101`, pick top candidate.
11. Confirm interest from both sides (switch users in header).
12. Enter Decision, heartbeat confirm from both sides.
13. Success: match status becomes `heartbeat`; nav switches to 心动 tab.

To demo the Discover companion chat:
- Return to AI tab (`/`) — DiscoverPage now shows because `harmonix_intro_seen` is set
- Tap the fake input bar or any topic card — fullscreen chat overlay opens
- Chat with the companion AI (streams via `/companion/chat`)
- Tap the history panel (right side) to view previous sessions

### 3.4 P1 feature walkthrough (after basic flow)

**合拍三子 tab:**

13. Go to 合拍 tab for user `101` — verify sub-tabs: "合拍候选" / "已表达" / "收到的心动".
14. Switch to user `102`. Confirm interest in user `101` from Matches（候选移入「已表达」）.
15. Switch back to `101` — "收到的心动" sub-tab now shows `102`'s pending interest.
16. Optional: open「套餐」试 A/B/C 演示支付；无会员时「申请看照片」走 B ¥10.

**Profile authenticity section:**

17. Go to 我的 tab for any user — scroll to the authenticity data section.
18. Verify "已提交" group shows verified docs; "待补充" group shows pending/missing items.
19. Tap an upload slot (photo/avatar) to confirm upload flow is accessible.

**Decision mutual banner:**

20. Create a match where only one side has confirmed (user `103` confirms interest in `104`, but `104` has not yet).
21. Open Decision page as user `104` — confirm no mutual banner shown.
22. Switch to `104`, confirm interest in `103`.
23. Open Decision page again as either user — green "对方已回应心动" banner should appear.
24. Heartbeat button now reads "确认心动，开始专属旅程".

## 4) Demo persona answers (open-conversation format)

These answers are for users **101–105** (personas unchanged). The live AI opens with one simple question, then may invite a story or ask a direct profile question. Paste a short 近况 line first if you want to follow that shape; the paragraphs below still work as either story turns or answers to a direct question. You can also use the scripts in section 4.1.

### User 101 - 苏菲亚

- 我叫苏菲亚，现在在上海做品牌策略。性格外向，喜欢和不同背景的人交流。
- 我想找认真且有成长型思维的关系，彼此能表达情绪，也能一起做长期规划，不是随便聊聊。
- 有分歧时我会先把情绪和事实分开，再直接沟通需求，目标是一起解决问题而不是争输赢。
- 我平时会去看展、和朋友聚会，也会安排运动和短途旅行；理想周末是白天户外、晚上深度聊天。
- 我重视家庭温度，希望两年左右进入婚姻，未来想要孩子，也希望双方都能兼顾事业和家庭。

### User 102 - 詹姆斯

- 我叫詹姆斯，在北京做技术产品经理。平时理性务实，但对亲密关系很投入。
- 理想关系是稳定、互相支持、可持续经营的，我希望双方都真诚负责，能一起面对现实问题。
- 我倾向直接沟通，会先确认彼此诉求，再给可执行方案；我不喜欢冷战，问题最好当天收敛。
- 我的生活方式比较平衡，工作日规律，周末会健身、做饭、和朋友小范围见面，也会读书充电。
- 我对婚姻是积极态度，愿意在两到三年内进入婚姻，核心是建立稳定温暖、互相成就的家庭。

### User 103 - 艾米丽

- 我叫艾米丽，在广州做插画相关工作。日常偏安静，熟悉以后会比较爱表达。
- 我期待一段有安全感、情绪上被看见的关系，希望对方温柔可靠，愿意花时间经营日常陪伴。
- 遇到冲突时我会先缓和气氛，确认对方情绪后再沟通，我不喜欢对抗，更希望彼此照顾感受。
- 我比较宅，喜欢做饭、看电影、整理家里，理想周末是一起散步、喝咖啡、慢慢聊天。
- 我很重视家庭，希望关系稳定后再谈婚姻，节奏可以稳一点，但希望双方都以长期为前提。

### User 104 - 凯文

- 我叫凯文，在深圳创业做消费科技。节奏快，精力旺盛，喜欢和有想法的人相处。
- 我想找既有情绪连接又有生活热情的关系，彼此鼓励探索，不把关系经营成打卡任务。
- 冲突时我会先把核心分歧讲清楚，再给方案推进，我接受不同观点，但不喜欢反复内耗。
- 我生活偏冒险，周末常去骑行、徒步、短途自驾，也会和朋友组织运动局。
- 我并不排斥婚姻，但更看重关系质量和共同成长，时机成熟再进入婚姻会更稳。

### User 105 - 莉莉

- 我叫莉莉，在成都做视觉设计。平时慢热，但熟悉后会很细腻地照顾关系。
- 我期待稳定而平等的长期关系，双方可以独立也可以互相依靠，愿意一起把生活过好。
- 有矛盾时我会先倾听，再用温和方式表达底线，尽量找双方都能接受的解法。
- 我的日常比较平衡，喜欢做饭、散步、看展，也会安排运动和短旅行，不追求极端节奏。
- 我希望两到三年内考虑结婚，前提是价值观一致、沟通顺畅，并且能一起面对现实问题。

## 4.1) Multi-Persona Demo Scripts

These three scripts provide detailed narratives covering different relationship styles. The presenter can copy-paste them in sequence as the AI asks questions, simulating a realistic 3-4 turn onboarding conversation. 

### Script A: Career-focused / Avoidant (事业导向 / 回避型)

我叫Alex，今年30岁，在一家互联网大厂带团队。我平时的生活几乎被工作填满了，虽然很忙，但我也很享受这种有挑战性的状态和打拼带来的成就感。我希望未来的另一半也能理解我的事业心，甚至我们可以在工作和认知上互相启发。

我其实比较需要自己的独立空间。周末如果有半天可以一个人安静地待着，看看书或者整理一下思绪，对我来说就是最好的充电。我不希望谈恋爱就意味着两个人必须24小时黏在一起，那种状态会让我觉得很有压迫感，我更倾向于高质量的陪伴，而不是数量上的叠加。

如果两个人有分歧或者矛盾，我习惯先冷静下来，把情绪和问题剥离开。我觉得很多时候吵架解决不了问题，反而会恶化关系。我会希望大家各自想清楚了，再坐下来理智地分析问题出在哪里，然后找到一个可执行的解决方案。对于婚姻，我目前的态度是顺其自然，觉得如果两个人状态好，结不结婚只是一种形式。

### Script B: Homebody / Anxious (居家型 / 焦虑型)

我叫Bella，在一家国企做行政工作，性格比较温和内向。相比起外面的喧嚣，我更喜欢待在家里。周末的时候，我会花时间做一顿好吃的，或者把家里打扫得干干净净，然后窝在沙发上看剧。我非常渴望拥有一段稳定、温暖的关系，能有一个人陪我分享这些日常的细碎和美好。

在感情里，我其实比较容易缺乏安全感。我希望另一半能经常给我一些正面反馈，比如每天的一句早安晚安，或者随时报备一下行踪，这些小小的举动都会让我觉得很踏实。我希望他能事事有回应，让我感觉到我是在被他在乎着的。

遇到矛盾的时候，我通常会比较敏感，情绪容易有波动。如果对方表现出冷淡或者想要回避，我会觉得很不安，甚至会不停地想确认他是不是不爱我了。我希望他能先安抚我的情绪，告诉我他还在，然后再一起慢慢解决问题。对于未来，我很希望能尽快建立一个小家庭，觉得有爱有家才算圆满。

### Script C: Adventurous / Secure (探索型 / 安全型)

我是Chris，是个自由摄影师。我非常热爱尝试新鲜事物，喜欢去不同的地方旅行，体验不一样的文化和生活方式。我觉得生命在于折腾和探索，所以我希望能找到一个愿意和我一起去冒险、对世界充满好奇心的人，两个人像战友一样，一起去经历这个世界的丰富多彩。

对于亲密关系，我觉得最重要的是彼此信任和相互支持。我们是一个团队，也是各自独立的个体。我不会去查对方的手机，也不会限制对方的交友圈。我们有各自的热爱，但当我们在一起的时候，又能产生1+1大于2的快乐。我能坦然地表达我的爱意，也能大方地接受对方的好。

如果在相处中产生摩擦，我觉得这很正常，毕竟每个人都有自己的想法。我会直接但温和地表达我的感受和需求，同时也愿意倾听对方的想法。我相信只要两个人是相爱的，并且愿意沟通，就没有什么是解决不了的。我不害怕冲突，反而觉得良性的冲突能让我们更了解彼此。我对婚姻持开放态度，觉得只要两个人感情到了，这就是水到渠成的事。

## 5) Troubleshooting during demo

- `503 USER_ONBOARD_AI_UNAVAILABLE` in UI:
  - Cause: AI service busy/unavailable during trait extraction.
  - Action: retry in UI after 10-30s; check header AI status indicator.
- `503 ONBOARD_SESSION_UNAVAILABLE`:
  - Cause: Redis unavailable or LLM failed to generate opening message.
  - Action: check Redis connection; page will show a static fallback opening.
- AI reply shows "AI 暂时不可用" in chat bubble:
  - Cause: streaming LLM call failed mid-response.
  - Action: retry by sending another message; session history is preserved.
- Extract button never appears:
  - Need covered_topics >= 4 OR message_count >= 8.
  - Share more details about: work, relationship vision, conflict style, lifestyle, family, or self-awareness.
- Scripted API demo fails with 5xx:
  - Cause: AI service unavailable or backend not ready.
  - Action: check header status indicator shows "AI可用" before running the script; verify backend health with `make backend-smoke`.
- No match list:
  - Ensure user has completed onboarding (`onboarding_stage=active`) or seed demo data.
- Heartbeat not eligible:
  - Check: `score > 0.80`, both users active, match status is `mutual`.
- Consent modal reappears:
  - Normal: modal only dismisses per session (no persistence in demo mode).
- Daily question doesn't load (P2):
  - Check Redis is running; `GET /api/v1/ai/daily-question` requires Redis for caching.
- Voice transcription unavailable (P2):
  - Mini program ASR calls `POST /api/v1/ai/speech-to-text`; requires `asr_api_key` in backend config.
  - If not configured, endpoint returns `503`; mini program falls back gracefully.
- Match feedback doesn't save (P2):
  - Requires `matches.feedback_text` and `matches.feedback_tags` columns to exist.
  - If database migration hasn't been applied, `POST /api/v1/match/{id}/feedback` will fail with 500.
- Intro page doesn't appear on fresh load (P3):
  - Check `localStorage["harmonix_intro_seen"]` is absent. Open DevTools → Application → Local Storage → delete the key to reset.
  - If key is present, `IntroGate` correctly skips Intro and shows Discover.
- iOS skip 后无法再次进入 onboarding：
  - 进入“我的” → “查看全部历史” → “清空全部”。清空后会重置本地 onboarding 完成标记，并重新进入建立档案流程。
- Companion chat overlay doesn't open (P3):
  - Ensure `POST /api/v1/companion/chat` is reachable — check backend logs for 404 (companion router may not be registered).
  - SSE protocol is identical to onboarding chat; same `delta`/`meta`/`done`/`error` event types.
- Topic cards show empty or error (P3):
  - `GET /api/v1/ai/discover-topics` is a static random sample — no AI key required.
  - If cards are missing, check the backend is running and the `ai_router` is registered.
- Companion session history empty after chat (P3):
  - Unified companion history now lives in the canonical conversation surface.
  - Check `/api/v1/conversation/sessions` instead of legacy `/api/v1/companion/sessions`.

## 6) Demo user registry

| ID  | 昵称   | 性别 | 年龄 | 城市 |
|-----|--------|------|------|------|
| 101 | 苏菲亚 | 女   | 28   | 上海 |
| 102 | 詹姆斯 | 男   | 30   | 北京 |
| 103 | 艾米丽 | 女   | 26   | 广州 |
| 104 | 凯文   | 男   | 32   | 深圳 |
| 105 | 莉莉   | 女   | 29   | 成都 |
| 106 | 艾瑞克 | 男   | 27   | 杭州（非主要 demo） |
| 107 | 大卫   | 男   | 34   | 南京 |
| 108 | 艾莉丝 | 女   | 25   | 武汉 |
| 109 | 汤姆   | 男   | 29   | 西安 |
| 110 | 柔伊   | 女   | 31   | 重庆 |
| 111 | 迈克尔 | 男   | 28   | 苏州 |
| 112 | 菲奥娜 | 女   | 27   | 厦门 |
| 113 | 理查德 | 男   | 33   | 长沙 |
| 114 | 格蕾丝 | 女   | 30   | 青岛 |
| 115 | 卢卡斯 | 男   | 26   | 大连 |

## 7) Related docs

- `docs/system-context-l1.md`
- `docs/system-context-l2.md`
- `docs/agent-error-prevention.md`
- `docs/ios-revamp-regression-checklist.md`

## 8) iOS revamp addendum (native app)

The native iOS app is the active client. Behavior changes relevant to demoing it:

- Root routing is server-authoritative (E1): the screen on launch is decided by the
  server `users.onboarding_stage` (+ whether a nickname exists), reconciled into the
  local cache in both directions. A stale/corrupted local flag no longer strands the
  user on the wrong page. Stages: `init -> active -> confirmed`.
- Match cards show an extended profile (B1): nickname, age/occupation/location/distance,
  verification badge, and rule-derived matched-preference (green) / risk (red) chips.
  `收到的心动` uses `GET /match/received-interests` exclusively.
- AI Tab first screen shows a structured profile summary + 最近认知更新 + an 吸引力和关系提升计划
  entry (C2; tab short label 吸引力提升). The plan detail page is reachable from both the AI Tab and 我的.
- Heartbeat AI toolbox has 5 tools (D2): 开场白 / 回复 / 冷场急救 / 约会建议 / 关系推进建议.
  Tools fill the composer draft only and never auto-send; the AI stays a sidecar.
- Decision access is membership-gated (A1): non-members get 403; blank heartbeat messages
  are rejected with an explicit 4xx code.
