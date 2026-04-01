# Harmonix Onboarding Demo Guide (合拍实验室 Flow)

This guide is the single source for running a high-quality onboarding demo in Harmonix (合拍实验室). It covers the revised flow per PM doc (合拍实验室.pdf), live demo steps, and copy-paste answers for five demo personas.

## 1) Architecture at a glance

Harmonix onboarding and matching follow a strict split:

- LLM responsibilities:
  - Generate personalized opening message from user profile (`GET /api/v1/user/onboard-session`)
  - Real-time counsellor-paced chat response per turn (`POST /api/v1/user/onboard-chat` → SSE)
  - Topic coverage detection after each turn (side call, max_tokens=100)
  - Steering evaluation every 10 turns (internal only, not shown to user)
  - Extract structured traits from full session history (`/api/v1/user/onboard`)
  - Generate explanations/suggestions (non-decision outputs)
- Deterministic responsibilities:
  - Candidate recall, score calculation, ranking
  - Match status transitions (`pending -> mutual -> heartbeat`)
  - `can_extract` gate: covered_topics >= 4 OR message_count >= 8 (rule-based, not LLM)
- Data path:
  - `onboard_session:{user_id}` Redis key (TTL 24h) — live chat history, covered topics, phase
  - `user_traits` stores trait output after extraction
  - `user_embeddings` stores vectorized trait summary
  - `matches` stores score and status
  - Redis caches read-heavy payloads (`traits:*`, `embedding:*`, `matches:*`)

Important: onboarding trait extraction is real AI-only in runtime flow. If AI is temporarily unavailable, API returns `503 USER_ONBOARD_AI_UNAVAILABLE`.

## 1.1) Live Chat Session Protocol

```
Frontend mount  →  GET /user/onboard-session
                   ← { session_id, opening_message (LLM), covered_topics, can_extract, phase }

User sends msg  →  POST /user/onboard-chat { message, session_id }
                   ← SSE stream:
                       data: {"type": "delta", "text": "今天"}    (multiple, streaming text)
                       data: {"type": "meta", "covered_topics": [...], "can_extract": false,
                              "phase": "exploration", "message_count": 3}
                       data: {"type": "done"}

Extract button  →  POST /user/onboard { chat_history: "(placeholder)" }
                   ← backend loads Redis session history → LLM extraction → traits
                   ← session deleted from Redis after successful extraction
```

Topic domains (6 total):
`work_identity` | `relationship_vision` | `conflict_approach` | `lifestyle_values` | `family_timeline` | `self_awareness`

Phase transitions: `rapport` (0–3 msgs) → `exploration` (4–10, covered<4) → `deepening` (11–20 or covered≥4) → `closing`

Steering check (every 10 turns): backend evaluates off_track_score + quality_score, injects
steering_instruction into next system prompt. Completely internal — user never sees it.

## 2) New UI flow (合拍实验室.pdf alignment)

```
首页 (Discover/AI tab)
  → [继续对话 →] → Welcome 页（首登前置）
      → ConsentModal（分级隐私同意）
      → 填写昵称/年龄/性别 → 三个按钮:
          [✨ 开始讲我的故事]  → Onboarding（实时AI咨询师对话）→ OnboardingReview
          [先看看有谁合拍]     → Matches
          [先跳过，稍后再说]   → Discover

Onboarding（实时AI咨询师，LLM每轮回复）:
  - 挂载时：GET /onboard-session → LLM生成个性化开场白（基于昵称/年龄/性别）
  - 每条用户消息：POST /onboard-chat → 流式AI回复（streaming SSE）
  - 后端内部：每10轮 steering check，调整引导方向（对用户透明）
  - 后端追踪：6个话题领域覆盖情况（不展示进度条给用户）
  - 提炼按钮：covered_topics >= 4 或 message_count >= 8 时出现
  - [跳过] 按钮随时可用 → 回到首页
  - 刷新可恢复对话（Redis 24h持久化）

OnboardingReview（提炼-确认-可编辑）:
  - 4个板块：优势 / 需要留意 / 理想画像 / 关系优先级
  - 每个标签可点击编辑或删除
  - [确认并查看合拍对象 →] → Matches
```
首页 (Discover/AI tab)
  → [继续对话 →] → Welcome 页（首登前置）
      → ConsentModal（分级隐私同意）
      → 填写昵称/年龄/性别 → 三个按钮:
          [✨ 开始讲我的故事]  → Onboarding（咨询师节奏）→ OnboardingReview
          [先看看有谁合拍]     → Matches
          [先跳过，稍后再说]   → Discover

Onboarding（咨询师节奏）:
  - 开放式对话，不强制5步
  - 用户每条消息后出现 Nudge chips（最多2个可选追问）
  - [跳过] 按钮随时可用
  - 用户分享 ≥ 2 条后，提炼按钮出现
  - 提炼成功后进入 OnboardingReview

OnboardingReview（提炼-确认-可编辑）:
  - 4个板块：优势 / 需要留意 / 理想画像 / 关系优先级
  - 每个标签可点击编辑或删除
  - [确认并查看合拍对象 →] → Matches
```

导航结构（3-tab互斥）:
- 无 heartbeat：AI | 合拍 | 我的
- 有 heartbeat：AI | 心动 | 我的

合拍页子tab（P1）:
- "合拍候选"：匹配列表，含优先级排序（▲▼）和等待时限 pill
- "收到的心动"：对方已确认感兴趣、等待当前用户回应的列表；由 `GET /api/v1/match/{user_id}/received-interests` 驱动

我的页新增（P1）:
- 真实性资料管理分组（已提交 / 待补充），文字档案已验证，照片/虚拟形象可上传

Decision 页改进（P1）:
- mutual 状态显示"对方已回应心动"绿色横幅
- 心动按钮在 mutual 状态显示"确认心动，开始专属旅程"
- 未满足条件时 hint 以 · 分隔多条原因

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

### 3.2 Demo modes

- Manual UI demo (recommended for presentation):
  - Use header quick users `101~105`
  - Click "继续对话" on the Discover page to enter Welcome
  - Complete consent → fill nickname/age/gender → start onboarding
  - Share a few messages, pick nudge chips, then extract traits
  - Confirm the review card, go to Matches
  - Confirm interest from both sides, then complete heartbeat
- Scripted API demo:
  - Requires AI service to be available first (check header status indicator shows "AI可用")
  - `source .venv/bin/activate && python backend/scripts/demo_three_users_flow.py`
  - This script runs all 5 users (101~105) through onboarding and finalizes one heartbeat pair
  - Note: file is named `demo_three_users_flow.py` for historical reasons but covers all 5 demo users

### 3.3 UI walkthrough (manual)

1. Switch to user `101` in the dev toolbar.
2. Click "继续对话 →" on the AI tab — lands on Welcome page.
3. Consent modal appears — choose your privacy tiers, confirm.
4. Fill in nickname (e.g. 苏菲亚), age (28), gender (女).
5. Click "✨ 开始讲我的故事" — enters Onboarding.
6. AI generates a personalized opening message (LLM call, ~1–2s).
7. Chat naturally — each AI reply streams in real-time word by word.
8. Continue until extract button appears (≥4 topics covered OR ≥8 messages sent).
9. Click "✨ 提炼我的特质，开始匹配". Review card appears — edit/delete any tags, then confirm → Matches.
10. Repeat for `102`, `103`, `104`, `105` (can use seed data shortcut).
11. Go to Matches for user `101`, pick top candidate.
12. Confirm interest from both sides (switch users in header).
13. Enter Decision, heartbeat confirm from both sides.
14. Success: match status becomes `heartbeat`; nav switches to 心动 tab.

### 3.4 P1 feature walkthrough (after basic flow)

**合拍 dual sub-tabs:**

13. Go to 合拍 tab for user `101` — verify two sub-tabs: "合拍候选" and "收到的心动".
14. Switch to user `102`. Confirm interest in user `101` from Matches.
15. Switch back to `101` — "收到的心动" sub-tab now shows `102`'s pending interest.
16. Use ▲▼ priority buttons on a candidate card in "合拍候选" to reorder by `interest_priority`.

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

These answers are for the counsellor-paced onboarding. Paste them as individual messages in the chat.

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

## 6) Demo user registry

| ID  | 昵称   | 性别 | 年龄 | 城市         |
|-----|--------|------|------|--------------|
| 101 | 苏菲亚 | 女   | 28   | Shanghai, CN |
| 102 | 詹姆斯 | 男   | 30   | Beijing, CN  |
| 103 | 艾米丽 | 女   | 26   | Guangzhou, CN|
| 104 | 凯文   | 男   | 32   | Shenzhen, CN |
| 105 | 莉莉   | 女   | 29   | Chengdu, CN  |
| 106 | Eric   | 男   | 27   | Hangzhou, CN (非主要demo) |

## 7) Related docs

- `docs/system-context-l1.md`
- `docs/system-context-l2.md`
- `docs/agent-error-prevention.md`
