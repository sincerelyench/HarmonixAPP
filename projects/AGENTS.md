# AGENTS.md

## 项目概览
合拍AI Onboarding Demo（Next.js 16 + React 19 + TS 5）。
- 产品定位：**合拍 AI · personal 社交 agent**。通用社交找人（兴趣 / 搭子 / 招聘 / 生意 / 共事 / 恋爱等均可），不是婚恋咨询师人设。
- 本次交付：**Onboarding Demo**（AI 欢迎 → 基础信息 → 语音对话 → 总结），含 LLM 总结、ASR/TTS 语音能力、Supabase 持久化。

## 目录结构（关键）
```
src/
├── app/
│   ├── page.tsx                       # 入口：渲染 OnboardingFlow
│   ├── globals.css                    # 设计 token、动画、aurora 背景
│   ├── layout.tsx                     # 字体（思源黑体）+ 主题
│   ├── ai/page.tsx                    # Grok 式 bot 列表主页 + 全屏对话（含自定义助手）
│   ├── match/
│   │   ├── page.tsx                   # 合拍 Tab（匹配列表）
│   │   └── candidate/[id]/page.tsx    # 候选人详情页
│   ├── crush/
│   │   ├── page.tsx                   # 心动 Tab（双向心动列表）
│   │   └── [id]/page.tsx              # 心动对话页
│   ├── profile/page.tsx               # 我的主页
│   ├── settings/page.tsx              # 设置页
│   └── api/
│       ├── llm/chat/route.ts          # 流式对话 (SSE)
│       ├── llm/insight/route.ts       # 实时认知标签提取
│       ├── llm/summary/route.ts       # 总结：自我画像/理想对象/提升计划
│       ├── tts/route.ts               # 文字转语音
│       ├── asr/route.ts               # 语音转文字
│       ├── onboarding/save/route.ts   # CRUD session（Supabase）
│       ├── match/candidates/route.ts  # 匹配候选人列表
│       ├── crush/route.ts             # 心动记录 CRUD
│       ├── crush/conversation/route.ts # 心动对话
│       └── profile/route.ts           # 用户档案
├── components/
│   ├── aura.tsx                       # 呼吸光晕 AI 形象
│   ├── cognitive-tags.tsx             # 4 维度认知卡片
│   ├── voice-input.tsx                # 麦克风录制 + ASR + 波形
│   ├── message-list.tsx               # 聊天气泡
│   ├── privacy-badge.tsx              # 隐私提示
│   ├── bot-list-home.tsx              # Grok 式主列表（合拍/心动/AI bots；无底栏）
│   ├── bottom-nav.tsx                 # deprecated no-op；heartbeat helper 仍导出
│   ├── onboarding-flow.tsx            # 4 步状态机
│   └── steps/
│       ├── welcome-step.tsx
│       ├── basic-info-step.tsx
│       ├── chat-step.tsx
│       └── summary-step.tsx
├── hooks/
│   └── use-onboarding-state.ts        # 4 步 state + 持久化（localStorage）
├── storage/database/
│   ├── supabase-client.ts             # service_role 客户端
│   └── shared/schema.ts               # Drizzle schema（含 onboarding_sessions、users、match_candidates、matches、crushes 等）
└── DESIGN.md                          # 设计语言
```

## 关键约定
- **包管理**：仅用 pnpm；用 `pnpm add / pnpm install`。
- **端口**：优先 5000；macOS AirPlay 占用时 `scripts/dev.sh` 回退 5001。HMR 自动。
- **Dev bundler**：自定义 `src/server.ts` 默认走 webpack（避免 iCloud 下 Turbopack FS cache 损坏）；需要 Turbopack 时设 `HA2_USE_TURBOPACK=1`。
- **目录**：源码在 `src/`，新增组件放 `src/components/` 或 `src/components/steps/`。
- **类型**：strict，避免 `any`；用 shadcn/ui 组件。
- **Hydration**：所有 `window`/`Date.now()`/随机数据必须在 `useEffect` 内。
- **head 标签**：禁止，用 metadata。
- **样式**：使用 `globals.css` 中定义的 CSS 变量（`--bg-deep`/`--accent-warm` 等），通过 `tailwindcss`/`@layer` 暴露的工具类。
- **人设**：用户可见表面与 system prompt 用 **personal 社交 agent**；禁止「婚恋咨询师」framing。LLM 不打匹配分、不改 `pending → mutual → heartbeat → closed`。

## 设计语言（参考 DESIGN.md）
- 深紫黑底 + 烛光橙主色 + 紫罗兰辅助 + 雾青点缀
- 字体：思源黑体 Noto Sans SC
- 核心意象：耐心倾听的 personal 社交 agent；Aura 呼吸光晕、慢节奏 ease-out、有节奏的 eureka
- 重要：避免科技蓝渐变 + 圆角卡片这种"安全但无聊"组合

## 数据模型
- `onboarding_sessions`：Onboarding 会话
- `users`：用户档案
- `match_candidates`：匹配候选人（Mock 数据）
- `matches`：匹配记录
- `crushes`：心动记录
- `crush_conversations`：心动对话
- `verification_documents`：认证文档

RLS 已启用，service_role_key 绕过。无需在代码里写 RLS policy。

## LLM 调用约定
- 模型：`doubao-seed-2-0-mini-260215`（稳）；流式用 lite
- 超时/失败：路由用 try/catch 兜底，summary 失败时返回固定 FALLBACK profile + `_fallback: true`
- 流式：chat 路由用 `ReadableStream` + `text/event-stream`
- 总结 prompt：见 `src/app/api/llm/summary/route.ts` 的 `SUMMARY_SYSTEM`

## 语音
- 录制：浏览器 `MediaRecorder`（webm/opus）
- ASR：POST `/api/asr` 用 `recognizeAudio({ url, format: 'webm' })`
- TTS：POST `/api/tts`（body 含 `text` + `voice` from `speakerForUserGender`）→ mp3；服务端 jupiter→uranus；浏览器 TTS 仅 `allowBrowserFallback`

## 调试
- 实时日志：`/app/work/logs/bypass/{app,dev,console}.log`
- 接口冒烟必须用 `test_run` 工具（不要 curl 绕过）

## 后续可扩展点
- 多 LLM Provider 切换（已抽象在 SDK 内）
- 真实音频可视化（用 Web Audio API 拿 AnalyserNode）
- 接 Supabase Auth 做用户隔离
- 把 session 状态从 localStorage 升到 cookie / 服务端
- 心动 Tab 的 AI 工具箱（恋爱管家/情感保险箱/战术急救）
- 真实性认证流程
