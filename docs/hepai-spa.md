# 合拍 AI SPA（`/spa`）

新产品表面，**不覆盖** live ha2（`/ha2`）。

## 品牌与愿景

- 品牌名：**合拍 AI**
- 定位文案：**你的 personal 社交 agent**
- 领域：通用找人（兴趣 / 搭子 / 招聘 / 生意 / 共事等），**不是约会-only，也不是婚恋咨询师**
- 核心价值：**日记优先**的 Personal Agent。目标：目的就是让我理解你；了解越深，再按需求推荐合适的人
- 匹配语义复用 Harmonix：`pending → mutual → heartbeat → closed`；LLM 仅特质/解释/对话，**不打分、不改状态**

## 代码位置

- 应用根目录：`projects/spa/`（与 `projects/` ha2 **并列独立**，独立依赖与构建）
- 演示用户：`101–105`（`POST /auth/wx_login` demo allowlist）

## SPA ↔ Harmonix 接线

浏览器只打同源 `/spa/api/hx/*`（`projects/spa/src/app/api/hx/[...path]/route.ts`），代理到 FastAPI `HARMONIX_API_INTERNAL`（默认 `http://127.0.0.1:18000/ha/api/v1`）。

| SPA 能力 | Harmonix API | 说明 |
|----------|--------------|------|
| 演示登录 | `POST /auth/wx_login` | 码 `101–105` |
| 日记 / 预设 / 自定义对话 | `POST /companion/chat` SSE | 传 `agent_brief` + `agent_title` → Personal Agent 模式（通用社交；跳过婚恋建档 steer / 咨询师人设）；SSE delta 字段为 `text` |
| 新建自定义助手 | `POST /bots/invent` | LLM 润色 title/subtitle/opening/system_prompt；失败则本地启发式 |
| Invent 首轮 | 同上 `companion/chat` | 创建需求作为 **第一条用户消息 seed**，立刻流式澄清/推进（`?seed=1`） |
| 合拍列表 | `GET /match/{user_id}` | 确定性打分仍在后端 |

客户端入口：`projects/spa/src/lib/harmonix-api.ts`（`streamCompanionChat` / `inventBotRemote` / `demoLogin` / `fetchMatches`）。

## 路由

| 路径 | 作用 |
|------|------|
| `/spa/` | Grok 式 bot 列表；左上头像→档案；右上 + 添加助手 |
| `/spa/bot/diary` | 日记主流程（结构化日记 → companion SSE + agent_brief） |
| `/spa/bot/archive` | 完善档案对话（Personal Agent brief） |
| `/spa/bot/*` | 预设 / 自定义助手；自定义 invent 后 `?seed=1` 踢首轮 |
| `/spa/match` | 合拍·推荐人（拉取 `/match/{user_id}`） |
| `/spa/profile` | 档案壳 + 本地日记摘要 |
| `/spa/api/hx/*` | Next 代理 → Harmonix FastAPI `/ha/api/v1` |

### 固定 bot（不可删）

1. **日记 · 陪伴** — 主路径
2. **合拍 · 推荐人** — 理解够深后推荐
3. **完善档案** — 把「你是谁 / 需要什么」说清楚

其余预设（当下需要 / 感恩与亮点 / 待办梳理）与 `custom_*` 可删可加。

## 本地开发

```bash
cd projects/spa
pnpm install
pnpm dev   # :5100，本地不设 basePath
```

需要 Harmonix 后端时：本机 FastAPI `127.0.0.1:18000`，代理默认 `HARMONIX_API_INTERNAL=http://127.0.0.1:18000/ha/api/v1`。

## 东京部署建议（协调者执行；本 PR 不 SSH）

| 项 | 建议 |
|----|------|
| 目录 | `/opt/harmonix-spa` |
| systemd | `harmonix-spa.service`（见 `projects/spa/deploy/harmonix-spa.service`） |
| 端口 | `127.0.0.1:15100`（勿占 ha2 `:15000` / FastAPI `:18000`） |
| nginx | `projects/spa/deploy/nginx-spa.snippet.conf` → `location /spa`；**不要动** `/ha2` |
| 公网 | `https://yqchen.blog/spa` |
| 构建 | `cd /opt/harmonix-spa && NEXT_PUBLIC_BASE_PATH=/spa pnpm build`，完成后再 `systemctl restart harmonix-spa` |
| FastAPI | 需部署含 companion `agent_brief`（合拍 AI personal 社交 agent 人设）与 `POST /bots/invent` 的后端；再 restart SPA |

构建时必须带 `NEXT_PUBLIC_BASE_PATH=/spa`，否则静态资源会打到站点根路径。

## 边界与后续

- **品牌**：用户可见表面为 **合拍 AI** / personal 社交 agent；localStorage key 仍可保留历史 `someone_*` 前缀以免清本地日记
- **ha2**：与 SPA 统一为 **personal 社交 agent** framing（不再使用婚恋咨询师人设）；SPA 日记/自定义仍可走 `agent_brief` Personal Agent 路径跳过建档 steer
- **后续**：推荐人完整表达/心动 UI、档案建设对齐 `/user/me`、日记结构化服务端落库

## 验证

- `cd projects/spa && pnpm ts-check`
- `NEXT_PUBLIC_BASE_PATH=/spa pnpm next build`
- 后端：`pytest backend/tests/test_bot_invent_service.py backend/tests/test_companion_service.py -q`；改契约时再 `make verify`
- 手动：登录 101 → 日记写入得流式回复 → `+` 描述「网球搭子」→ 进对话即见用户 seed + AI 澄清问句 → `/ha2` 未改

> 历史文档名 `docs/someone-spa.md` 已迁到本文件。
