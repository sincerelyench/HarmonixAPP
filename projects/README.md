# 合拍实验室 Onboarding Demo

> AI 婚恋咨询师 Onboarding 流程演示。基于 PRD「合拍实验室需求文档」中 Onboarding 模块的完整实现：AI 欢迎 → 基础信息 → 语音倾听 → 总结画像。包含 LLM 总结、ASR/TTS 语音能力、Supabase 持久化、实时认知增长。

## 产品定位

- **目标用户**：25-40 岁，希望通过深度自我探索解决婚恋问题的人群
- **本次交付范围**：Onboarding 流程（不包含合拍推荐、心动撮合、合拍 Tab、我的 Tab）
- **核心价值主张**：在决定找谁之前，先认识自己；让 AI 陪你梳理需求 → 提炼画像 → 给出提升路径

## 技术栈

| 类别 | 选型 | 用途 |
|------|------|------|
| 框架 | Next.js 16（App Router） | 全栈应用、API Routes、SSR |
| UI 库 | React 19 + TypeScript 5 | 组件化、类型安全 |
| 样式 | Tailwind CSS 4 + 自定义 design tokens | 主题化、暗色优先 |
| 组件 | shadcn/ui（Radix UI 内核） | Button、Card、Dialog 等基础组件 |
| LLM | `coze-coding-dev-sdk` / `DOUBAO_LLM_MODEL`（默认 `doubao-seed-2-0-pro-260215`） | 对话流、洞察提取、结构化总结 |
| 语音 | 同上 SDK（TTS / ASR） | 文字→语音、语音→文字 |
| 数据库 | Supabase + Drizzle ORM | 持久化会话、消息、画像 |
| 包管理 | pnpm（必须） | 沙箱强制 |
| 端口 | 5000（本机若被占用则回退 5001） | HMR 热更；见 `.coze` / `scripts/dev.sh` |

## 快速开始

```bash
# 安装依赖
pnpm install

# 本机开发（推荐）
pnpm dev

# 或在 Coze 沙箱中
coze dev

# 构建生产版本（默认 basePath=/ha2）
pnpm build   # 或 coze build

# 启动生产服务器
pnpm start   # 或 coze start
```

浏览器打开 `http://localhost:5000`（macOS 若 AirPlay 占用 5000，则用 `http://localhost:5001`）。AI 页：`/ai`（生产反代路径为 `/ha2/ai`）。

> 本机需 Docker 中的 Postgres/Redis（`127.0.0.1:5432` / `:6379`）。`projects/.env` 可覆盖根目录 `.env` 的 `DATABASE_URL` / `REDIS_URL`；Doubao 等密钥仍读仓库根 `.env`。
> 本地自定义 server 默认用 webpack（`HA2_USE_TURBOPACK=1` 可切回）；若 `.next` 已损坏可 `rm -rf .next` 后重开 `pnpm dev`。

## 项目结构

```
.
├── DESIGN.md                                       # 设计语言（颜色/字体/动效/禁忌）
├── AGENTS.md                                       # 项目工程规范
├── package.json / pnpm-lock.yaml / .coze           # 项目配置
├── src/
│   ├── app/
│   │   ├── layout.tsx                              # 根布局：字体、metadata
│   │   ├── page.tsx                                # 首页：渲染 <OnboardingFlow />
│   │   ├── globals.css                             # 设计 token、动画、aurora 背景
│   │   ├── robots.ts                               # SEO
│   │   └── api/
│   │       ├── llm/
│   │       │   ├── chat/route.ts                   # 流式对话 (SSE)
│   │       │   ├── insight/route.ts                # 实时认知标签提取
│   │       │   └── summary/route.ts                # 总结：自我画像/理想对象/提升计划
│   │       ├── tts/route.ts                        # 文字转语音
│   │       ├── asr/route.ts                        # 语音转文字
│   │       └── onboarding/save/route.ts            # CRUD session (Supabase)
│   ├── components/
│   │   ├── onboarding-flow.tsx                     # 4 步状态机主容器
│   │   ├── aura.tsx                                # 呼吸光晕 AI 形象
│   │   ├── cognitive-tags.tsx                      # 4 维度认知卡片（实时增长）
│   │   ├── voice-input.tsx                         # 麦克风录制 + ASR + 波形
│   │   ├── message-list.tsx                        # 聊天气泡
│   │   ├── privacy-badge.tsx                       # 隐私浮签（带眼睛图标）
│   │   ├── text-input-dialog.tsx                   # 文字输入兜底
│   │   ├── steps/
│   │   │   ├── welcome-step.tsx                    # 步骤 1：AI 欢迎
│   │   │   ├── basic-info-step.tsx                 # 步骤 2：基础信息
│   │   │   ├── chat-step.tsx                       # 步骤 3：语音对话
│   │   │   └── summary-step.tsx                    # 步骤 4：总结画像
│   │   └── ui/                                     # shadcn/ui 基础组件（不要修改）
│   ├── hooks/
│   │   ├── use-onboarding-state.ts                 # 4 步 state + localStorage 持久化
│   │   └── use-mobile.ts                           # 响应式断点
│   ├── lib/
│   │   └── utils.ts                                # cn() 合并 className
│   ├── server.ts                                   # 自定义 HTTP 服务器（端口 5000）
│   └── storage/database/
│       ├── supabase-client.ts                      # service_role 客户端（绕过 RLS）
│       ├── shared/schema.ts                        # Drizzle Schema（onboarding_sessions 等）
│       └── shared/relations.ts                     # 表关系
└── llm-smoke.cjs                                   # 临时脚本（如有，已 gitignore）
```

## Onboarding 流程

```
+----------+   下一步   +-----------+   进入对话   +---------+   我说完了   +----------+
| Welcome  |  --------> | BasicInfo |  ----------> |  Chat   |  ---------> | Summary  |
|  AI 欢迎  |            | 基础信息   |              | 语音倾听 |             | 总结画像  |
+----------+            +-----------+              +---------+             +----------+
   Aura 呼吸             昵称/年龄/性别             ASR+LLM                  三栏结构
   价值主张卡             隐私提示                  认知卡片增长              语音播报
   「开始了解我」                                     「我说完了」              「我要修改/基本准确」
```

主容器 `src/components/onboarding-flow.tsx`：
- 持有 `step` 状态：`welcome` | `info` | `chat` | `summary`
- 持有会话级 state：profile、messages、cognitiveCards、profile
- 通过 `useOnboardingState` 同步到 localStorage（断网可恢复）
- 步骤切换时使用 `cross-fade + 12px 上推 400ms` 过渡

## API 接口一览

所有接口均为 `POST` + JSON，路径映射：`src/app/api/<name>/route.ts` → `/api/<name>`。

### 1. `POST /api/llm/chat` — 流式对话
- 请求：`{ system?: string, messages: ChatMessage[] }`
- 响应：`text/event-stream` (SSE)，逐步吐出 LLM 输出
- 模型：`DOUBAO_LLM_MODEL`（默认 `doubao-seed-2-0-pro-260215`）
- 用途：Chat 步骤中 AI 回应用户的追问

### 2. `POST /api/llm/insight` — 实时认知标签提取
- 请求：`{ messages: ChatMessage[] }`
- 响应：`{ self: {tags, detail}, ideal: {tags}, priority: {tags}, improvement: {tags} }`
- 用途：每次用户说完一段，自动从对话中抽取 4 个维度的关键词，驱动认知卡片的「增长」

### 3. `POST /api/llm/summary` — 结构化总结
- 请求：`{ profile: {nickname,age,gender}, messages: ChatMessage[] }`
- 响应：
  ```json
  {
    "self": {
      "relationship": "28岁单身设计师...",
      "personality": ["敏感细腻", "渴望被照顾"],
      "coreIssue": "...",
      "growthPoints": ["学习更主动地表达情绪需求", "..."]
    },
    "ideal": {
      "archetype": "情绪稳定型",
      "description": "...",
      "appearance": "干净清秀",
      "income": "未提及",
      "personality": "情绪稳定，能有效沟通",
      "values": "重视亲密关系中的坦诚沟通"
    },
    "plan": [
      { "title": "练习非暴力沟通表达", "priority": "P1", "detail": "..." },
      { "title": "情绪日记", "priority": "P1", "detail": "..." }
    ]
  }
  ```
- 失败兜底：返回固定 `FALLBACK` profile 并标记 `_fallback: true`
- 用途：Chat 步骤结尾生成总结页内容

### 4. `POST /api/tts` — 文字转语音
- 请求：`{ text: string, voice?: string, speed?: number }`
- 响应：`audio/mpeg` 二进制（mp3）
- 用途：总结页「▶ 播放描述」/「语音播报」按钮

### 5. `POST /api/asr` — 语音转文字
- 请求：`{ url?: string, format?: 'webm' | 'wav' | 'mp3' }`
- 响应：`{ text: string }`
- 用途：VoiceInput 组件录音完成后识别用户说的内容

### 6. `POST /api/onboarding/save` — 会话持久化
- 请求：
  ```ts
  // create
  { action: "create", profile: {nickname,age,gender}, messages: ChatMessage[], cognitiveCards: CognitiveCard[] }
  // get
  { action: "get", id: string }
  // finish
  { action: "finish", id: string, profile: SummaryProfile }
  ```
- 响应：`{ id: string }` 或 `{ session: OnboardingSession | null }`
- 用途：保存用户 Onboarding 会话到 Supabase

## 数据模型

Supabase 表 `onboarding_sessions`（定义见 `src/storage/database/shared/schema.ts`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | uuid PK | 会话唯一标识 |
| `nickname` | text | 用户昵称 |
| `age` | integer | 年龄 |
| `gender` | text | female / male / other |
| `status` | text | in_progress / completed |
| `messages` | jsonb | 对话历史（`ChatMessage[]`） |
| `profile` | jsonb | 总结画像（`SummaryProfile`） |
| `created_at` | timestamp | 创建时间 |
| `updated_at` | timestamp | 更新时间 |

- RLS 已启用，service_role_key 绕过；无需在代码里写 policy
- 触发器自动建表 + 启用 RLS（执行 `coze-coding-ai db upgrade` 即可）
- 客户端存 `sessionId` 到 localStorage，断网/刷新后可恢复

## 关键实现细节

### 1. AI 形象 Aura
`src/components/aura.tsx`：纯 CSS 生成的同心圆呼吸光晕（scale 1→1.04、opacity 0.85→1、3s 循环），辅以 8 个粒子光点漂浮，传达「温柔倾听、不可名状」的存在感。不用真人头像，避开恐怖谷。

### 2. 语音录制 + 实时反馈
`src/components/voice-input.tsx`：
- 使用浏览器 `MediaRecorder({ mimeType: 'audio/webm;codecs=opus' })` 录 5s 切片
- 松开即自动 POST `/api/asr` 识别
- 通过 `forwardRef` 暴露 `startRecording()` / `stopRecording()` 给父组件
- 状态回调 `onStatusChange("recording" | "processing" | "ready")` 驱动 ChatStep 顶部的「正在听取中…」状态条

### 3. 认知卡片实时增长
- 每次用户输入后，ChatStep 自动调用 `/api/llm/insight`
- 对比新旧 tags，新出现的 tag 通过 `setCognitiveCards` 合并入对应维度
- 卡片新增 tag 时播放 eureka 动效（卡片从 `y=12, opacity=0` 上升，280ms）
- 4 维度：`self`（对你的了解）/ `ideal`（理想对象画像）/ `priority`（婚恋优先级）/ `improvement`（提升建议）

### 4. LLM 总结 Prompt
`src/app/api/llm/summary/route.ts` 的 `SUMMARY_SYSTEM`：
- 角色：合拍实验室 AI 婚恋咨询师
- 输出要求：严格 JSON；`ideal` 必须是结构化对象（appearance / income / personality / values），用户未提及的字段填 `"未提及"`
- 失败兜底：返回固定 `FALLBACK` profile，附加 `_fallback: true`，前端可降级渲染

### 5. 总结页结构（严格对齐 PRD）
- **我理解的你**：婚恋状态 / 性格特质 / 核心问题 / 可提升点 + 顶部「▶ 播放描述」按钮
- **理想画像**：archetype 原型 + 描述 + 结构化字段（外貌 / 收入 / 性格 / 价值观）
- **吸引力提升计划**：按 P1/P2/P3 优先级排序的任务卡，每张含标题 + 详情
- **反馈回路**：底部「我要修改 / 基本准确」双按钮（PRD 明确要求）

### 6. 状态机持久化
`src/hooks/use-onboarding-state.ts`：
- 单个 hook 管理 4 步 state + profile + messages + cognitiveCards
- 自动同步到 `localStorage["hp:onboarding"]`
- 首次挂载从 localStorage 恢复，支持断网重连

### 7. TTS 播放
- 总结页用 `fetch('/api/tts', { body: { text } })` 拿 mp3
- 转为 `Blob` → `URL.createObjectURL` → `<audio>` 播放（不用 `<a download>` 跨域会失效）
- 播放结束 `URL.revokeObjectURL` 释放内存

## 设计语言（详见 DESIGN.md）

- **意象锚点**：「临窗烛光下的耐心倾听者」—— 柔、暖、私密、不打扰
- **配色**：深紫黑底 `#0E0B1A` + 烛光橙 `#F5C9A8` + 星紫 `#9B7FE8` + 雾青 `#7DD3C0`
- **字体**：思源黑体 Noto Sans SC（中文）+ Inter（英文）
- **动效**：cubic-bezier(0.16, 1, 0.3, 1)、呼吸 3s、eureka 280ms、cross-fade 400ms
- **禁忌**：无表情符号、无桃粉玫红、无真人头像、无「恭喜🎉」廉价激励、无刺眼强光

## 开发约定（详见 AGENTS.md）

- 包管理：**仅用 pnpm**（禁止 npm/yarn）
- 端口：**5000**（禁止 9000）
- Hydration：所有 `window` / `Date.now()` / 随机数据必须在 `useEffect` 内
- 禁止 `<head>` 标签，用 `metadata` API
- TypeScript strict，避免 `any`，用 shadcn/ui 组件
- 静态检查：`pnpm lint`、`pnpm ts-check`
- 接口冒烟：必须用 `test_run` 工具（不要 curl 绕过）
- 日志路径：`/app/work/logs/bypass/{app,dev,console}.log`

## 调试速查

| 问题 | 入口 |
|------|------|
| 服务挂了 | `tail -n 30 /app/work/logs/bypass/dev.log` |
| LLM 调用报错 | 同上 + 检查 `src/app/api/llm/*/route.ts` |
| 数据库连接失败 | `src/storage/database/supabase-client.ts` 是否已复制 |
| 浏览器 mic 失败 | 检查 `navigator.mediaDevices.getUserMedia` 是否被禁用 |
| 类型错误 | `pnpm ts-check` |

## 后续可扩展点

- [ ] 多 LLM Provider 切换（已抽象在 SDK 内）
- [ ] 真实音频可视化（用 Web Audio API 拿 AnalyserNode）
- [ ] 接 Supabase Auth 做用户隔离
- [ ] session 状态从 localStorage 升到 cookie / 服务端
- [ ] 合拍推荐 Tab（PRD 后续模块）
- [ ] 心动撮合 Tab（PRD 后续模块）
- [ ] 我的主页（PRD 后续模块）
- [ ] 多身份军师（红娘 / 闺蜜 / 战术参谋）

## 访问

服务运行在沙箱 5000 端口。开发环境通过 `${COZE_PROJECT_DOMAIN_DEFAULT}` 域名对外暴露。
