# 合拍 AI SPA (`/spa`)

独立于 ha2（`/ha2`）的新产品表面。品牌：**合拍 AI** · **你的 personal 社交 agent**。

## 产品

- 通用社交 + Personal Agent：兴趣 / 搭子 / 招聘 / 生意 / 共事…
- Grok 式 bot 列表主页；固定主 bot：婚恋档案；另固定合拍·推荐人、日常生活记录；欢迎后先落档案 onboard，再渐进解锁
- 日记优先：目的就是让我理解你；理解够深再推荐合适的人
- 合拍语义复用 Harmonix：`pending → mutual → heartbeat → closed`；LLM 不打分
- **不是**婚恋咨询师 framing（ha2 / SPA / backend 统一为 personal 社交 agent）

## 本地

```bash
cd projects/spa
pnpm install
pnpm dev          # 默认 :5100，无 basePath
```

生产构建：

```bash
NEXT_PUBLIC_BASE_PATH=/spa pnpm build
PORT=15100 HOST=127.0.0.1 COZE_PROJECT_ENV=PROD pnpm start
```

## 路由

| 路径 | 说明 |
|------|------|
| `/` 或 `/spa/` | bot 列表主页 |
| `/spa/bot/diary` | 日记主流程 |
| `/spa/bot/archive` 等 | 档案 / 预设 / 自定义助手 |
| `/spa/` | 首次双屏轨道欢迎（合拍 AI）→ bot 列表 |
| `/spa/match` | 合拍·推荐人 stub |
| `/spa/profile` | 档案壳 |
| `/spa/api/hx/*` | 代理到 Harmonix FastAPI `/ha/api/v1` |

无演示用户切换（HX-19 已移除 101–105）。

## 部署（东京，由协调者执行）

1. 同步构建产物到 `/opt/harmonix-spa`
2. 安装 `deploy/harmonix-spa.service` → `systemctl enable --now harmonix-spa`
3. nginx 加入 `deploy/nginx-spa.snippet.conf`（勿改 `/ha2`）
4. 建议 URL：`https://yqchen.blog/spa`

详见仓库 `docs/hepai-spa.md`。
