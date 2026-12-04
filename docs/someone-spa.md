# Someone SPA（`/spa`）

新产品表面，**不覆盖** live ha2（`/ha2`）。

## 品牌与愿景

- 品牌名：**Someone**（全表面一致；可把「合拍」作为推荐能力名，不是实验室品牌）
- 定位：通用社交 + Personal Agent——帮用户找到需要的人（恋爱、兴趣、共事、求职、陌生人等），**不是约会-only**
- 核心价值：**日记优先**的 Personal Agent。目标文案：目的就是让我理解你；了解越深，再按需求推荐合适的人
- 匹配语义复用 Harmonix：`pending → mutual → heartbeat → closed`；LLM 仅特质/解释/对话，**不打分、不改状态**

## 代码位置

- 应用根目录：`projects/spa/`（与 `projects/` ha2 **并列独立**，独立依赖与构建）
- 演示用户：`101–105`（`POST /auth/wx_login` demo allowlist）

## 路由

| 路径 | 作用 |
|------|------|
| `/spa/` | Grok 式 bot 列表；左上头像→档案；右上 + 添加助手 |
| `/spa/bot/diary` | 日记主流程（结构化日记 → companion SSE） |
| `/spa/bot/archive` | 完善档案对话 stub |
| `/spa/bot/*` | 预设 / 自定义助手 |
| `/spa/match` | 合拍·推荐人（拉取 `/match/{user_id}` stub） |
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

构建时必须带 `NEXT_PUBLIC_BASE_PATH=/spa`，否则静态资源会打到站点根路径。

## 边界与后续

- **本 PR（scaffold）**：品牌壳 + bot 列表 + 日记主流程 stub + Harmonix 登录/companion/match 接线
- **后续 PR**：推荐人完整表达/心动 UI、档案建设对齐 `/user/me`、日记结构化落库、自定义 bot 服务端 invent

## 验证

- `cd projects/spa && pnpm ts-check`
- `NEXT_PUBLIC_BASE_PATH=/spa pnpm next build`
- 手动：打开 bot 列表 → 日记写入 →（后端可用时）companion 流式回复 → 合拍页拉列表
- **不**跑全仓 `make verify` 作为本表面回归（未改 FastAPI 契约）；若改了匹配边界再补 smoke
