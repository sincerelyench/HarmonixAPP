# HarmonixAPP（合拍实验室）

## Start Here (for agents and contributors)

Read in this exact order before editing code:

1. `docs/agent-error-prevention.md`
2. `docs/system-context-l1.md`
3. `docs/system-context-l2.md`
4. `docs/onboarding-demo.md`

一个 AI Native 的婚恋匹配与关系辅导 MVP。项目目标不是做“泛聊天”，而是围绕“认真关系”构建一条可解释、可落地、可演示的闭环：

- Onboarding：用 LLM 从用户自述中提取结构化人格与关系特征
- Matching：用**纯确定性算法**做召回 + 打分 + 排序
- Decision：在高置信匹配上触发 heartbeat（双方确认后进入排他模式）
- Chat Coach：提供回复建议和流式辅导（建议不自动发送）
- Verification：材料上传与审核，支持最小可用风控门槛

---

## 1. Context（为什么做、怎么做）

Harmonix 的设计核心是把 LLM 放在“擅长语义理解与表达”的位置，把核心决策留给“可审计、可复现”的算法。

### 1.1 产品原则

- LLM 只做三件事：
  - 画像提取（从聊天中抽取 traits）
  - 可读解释（把打分结果转成人类可读理由）
  - 对话建议（给用户草稿，不自动发送）
- 匹配主链路（召回、打分、排序、状态流转）**不依赖 LLM**
- 所有匹配结果都包含 `score_breakdown`，支持审计和可解释

### 1.2 技术栈

- Backend：FastAPI + SQLAlchemy Async + Python 3.12
- DB：PostgreSQL 16 + pgvector（向量召回）
- Cache：Redis 7（traits/embedding/matches/conversation）
- Storage：MinIO（S3 协议）
- Frontend：React + TypeScript + Vite + Tailwind
- LLM：Qwen（DashScope OpenAI-compatible，核心演示链路建议使用真实配置）

### 1.3 当前仓库关键目录

```text
backend/app/
  api/           # 路由层，仅做参数/错误映射
  services/      # 核心业务逻辑
  utils/         # scoring / embedding / logging
  db/            # schema.sql, database, redis
frontend/src/
  pages/         # Onboarding / Matches / Chat / Decision / Verify
  api/           # typed api client
android/         # Android (Jetpack Compose) sparse client, same API
backend/scripts/
  seed_demo.py   # 演示数据注入
  smoke_e2e.py   # 端到端烟雾测试
  ngrok_diag.py  # ngrok 间歇性 hostname 故障证据采集与时间线分析
```

---

## 2. 系统流程（端到端）

一次完整体验大致如下：

1. 用户提交 onboarding 文本到 `/api/v1/user/onboard`
2. `user_modeling` 调用 LLM 提取 10 个 traits，并写入 `user_traits`
3. 生成 embedding，写入 `user_embeddings`
4. `/api/v1/match/` 先向量召回 top-50，再确定性打分，返回 top-10
5. 双方通过 `/api/v1/match/{id}/confirm` 标记意向，达成 mutual
6. `/api/v1/decision/{id}` 分析是否可 heartbeat（规则判定）
7. 双方通过 `/api/v1/decision/{id}/heartbeat` 确认后进入排他模式
8. `/api/v1/chat/suggest` 和 `/api/v1/chat/stream` 提供聊天建议/辅导
9. `/api/v1/verify/upload` + review 接口完成材料审核流

---

## 3. 算法设计（重点）

### 3.1 Trait 抽取与画像建模

输入：onboarding 自述文本

输出：10 个关系相关 trait（包含数值和类别）

- 数值 trait：`extroversion`, `marriage_priority`（0~1）
- 类别 trait：`attachment_style`, `communication_style`, `love_language`, `conflict_style`, `financial_attitude`, `lifestyle`
- 文本 trait：`family_vision`, `values`

实现路径：

- `LLMService.structured_output()` 约束 JSON 输出
- Pydantic 模型校验（不合法直接 422）
- 覆盖写入 `user_traits`
- 生成/更新 `user_embeddings`
- 失效缓存：`traits:{user_id}`、`embedding:{user_id}`、`matches:{user_id}`

### 3.2 候选召回（Recall）

目标：快速从全量用户中筛出高相关候选，降低后续精排开销。

- 首选路径：pgvector 余弦距离 ANN
  - SQL 使用 `ORDER BY embedding <=> CAST(:embedding AS vector)`
  - 取 top-50 候选
- 降级路径：用户尚无 embedding 时，按活跃阶段用户做普通查询

### 3.3 匹配打分（Deterministic Scoring）

最终分数是 7 个维度的加权和，权重和为 1.0。

| 因子 | 权重 | 说明 |
|---|---:|---|
| attachment | 0.25 | 依恋类型兼容矩阵 |
| extroversion | 0.15 | `1 - abs(a-b)` |
| communication | 0.15 | 沟通风格兼容矩阵 |
| love_language | 0.10 | 爱的语言兼容矩阵 |
| conflict | 0.15 | 冲突风格兼容矩阵 |
| financial | 0.10 | 财务态度兼容矩阵 |
| marriage_priority | 0.10 | `1 - abs(a-b)` |

计算公式：

```text
score = Σ(weight_i * factor_i)
```

每个候选都返回：

- `score`：总分
- `score_breakdown`：各因子分项（用于解释和前端可视化）

### 3.4 匹配对规范化与去重

匹配对一律存储为 `(user_low, user_high)`，并有唯一约束，避免 `(A,B)` 与 `(B,A)` 重复。

### 3.5 决策引擎（Heartbeat 规则）

heartbeat 的状态流转是规则驱动，不由 LLM 决策。

触发资格：

- `score > 0.80`
- 双方 `onboarding_stage` 属于 `active/confirmed`
- `match.status == mutual`

确认逻辑：

- 单方确认：仍为 `mutual`
- 双方确认：进入 `heartbeat`
- 进入 `heartbeat` 后：双方其它 `pending/mutual` 匹配关闭，进入排他模式

并发安全：`confirm_heartbeat` 使用 `SELECT ... FOR UPDATE` 防止竞态。

### 3.6 LLM 与热路径边界

- 打分路径：不调用 LLM，保障性能和确定性
- 解释路径：可调用 LLM（并缓存），失败时有 deterministic fallback 文案

---

## 4. 数据与缓存

### 4.1 主要表

- `users`
- `user_traits`
- `user_embeddings`
- `matches`
- `conversations`
- `events`
- `user_documents`

DDL 在 `backend/app/db/schema.sql`。

### 4.2 Redis key 约定

- `traits:{user_id}`（1h）
- `embedding:{user_id}`（24h）
- `matches:{user_id}`（15m）
- `conv:{match_id}`（30m）
- `explanation:{match_id}`（1h）

---

## 5. 本地运行

### 5.1 前置依赖

- Docker / Docker Compose
- Python 3.12+
- Node.js 18+

### 5.2 环境变量

从模板创建 `.env`：

```bash
cp .env.example .env
```

说明：

- 建议配置 Qwen，确保 onboarding trait extraction 为真实 AI 分析
- `ADMIN_REVIEW_KEY` 需要和你请求审核接口时的 header 一致

### 5.3 一键启动（推荐）

```bash
./start.sh
```

脚本会自动完成以下所有步骤，**已完成的步骤会自动跳过**：

1. 检查 Docker 是否运行
2. 启动 Docker 服务（postgres / redis / minio），等待健康检查通过
3. 创建 Python venv（`.venv`）
4. 安装 Python 依赖（`requirements.txt` 未变动时跳过）
5. 安装 Node 依赖（`package.json` 未变动时跳过）
6. 注入 demo 数据（users 101-105 已存在时跳过）
7. 启动后端（uvicorn，日志写入 `/tmp/harmonix-backend.log`）
8. 启动前端（vite dev，日志写入 `/tmp/harmonix-frontend.log`）

启动完成后输出：

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Harmonix is ready
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Frontend  →  http://localhost:5173
  Backend   →  http://localhost:8000/healthz
  API docs  →  http://localhost:8000/docs
```

停止所有服务：

```bash
./stop.sh
```

### 5.3b 仅启动后端（无需前端）

Mini Program / iOS 开发通常只需要后端。`start-backend.sh` 只启动 Docker 服务 + uvicorn，跳过前端：

```bash
./start-backend.sh
```

如需公网 HTTPS 隧道（微信小程序域名校验、iOS 远程测试）：

```bash
START_NGROK=1 ./start-backend.sh
```

脚本会自动启动 ngrok 后台隧道并从 API 提取公网 URL。停止时 `./stop.sh` 也会一并停止 ngrok。

---

### 5.4 手动分步启动

如需单独控制各步骤：

```bash
# 1. 启动基础服务
docker compose up -d postgres redis minio

# 2. 安装依赖
make backend-install
make frontend-install

# 3. 注入演示数据
make backend-seed

# 4. 启动后端
make backend-run

# 5. 启动前端（另开终端）
make frontend-dev
```

健康检查：

```bash
curl http://localhost:8000/healthz
```

期望返回：

```json
{"status":"ok"}
```

访问前端：`http://localhost:5173`

脚本会写入 6 个 persona（101~106）、全量 pair match、以及一段预置对话。

### 5.5 微信小程序本地配置（首次必做）

`miniprogram/project.config.json` 里的 `appid` 已改为占位符：

```json
"appid": "__LOCAL_WECHAT_APPID__"
```

每位开发者首次在微信开发者工具打开 `miniprogram/` 前，请先改成自己小程序的 `appid`，否则无法正常预览/调试。

建议：

- 仅在本地修改 `miniprogram/project.config.json`
- 不要把个人 `appid` 提交到仓库
- 提交前可执行 `git diff miniprogram/project.config.json` 自检

**后端域名访问方式：**

- **方式一（ngrok 推荐）**：`START_NGROK=1 ./start-backend.sh`，用 ngrok 提供的 HTTPS 公网 URL 作为小程序后端地址，无需修改域名校验设置
- **方式二（本地直连）**：使用 `http://127.0.0.1:8000`，但必须在微信开发者工具勾选「详情 → 本地设置 → 不校验合法域名」

---

## 6. Demo 演示步骤（推荐照着走）

你可以用两种方式：自动烟雾测试 or 手动 API 演示。

### 6.1 自动烟雾测试（一键）

```bash
ADMIN_REVIEW_KEY=<你的ADMIN_REVIEW_KEY> make backend-smoke
```

覆盖流程：

1. onboarding 两个用户
2. 读取用户画像
3. 获取匹配列表
4. 确认匹配意向
5. 决策分析
6. heartbeat 双方确认
7. chat suggest
8. verification 上传 + 审核

成功标志：输出 `smoke e2e passed`。

### 6.2 手动 API 演示（可讲解算法）

1) Onboarding

```bash
# 先登录拿 token
TOKEN=$(curl -s -X POST http://localhost:8000/api/v1/auth/wx_login \
  -H "Content-Type: application/json" \
  -d '{"code":"301"}' | jq -r '.access_token')

curl -X POST http://localhost:8000/api/v1/user/onboard \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"chat_history":"我重视长期关系，喜欢直接沟通，希望两年内结婚。"}'
```

2) 取匹配

```bash
curl http://localhost:8000/api/v1/match/ \
  -H "Authorization: Bearer $TOKEN"
```

重点观察返回中的：

- `score`
- `score_breakdown`
- `ai_reason_text`

3) 单方确认意向

```bash
curl -X POST http://localhost:8000/api/v1/match/<match_id>/confirm \
  -H "Authorization: Bearer $TOKEN"
```

4) 决策分析

```bash
curl http://localhost:8000/api/v1/decision/<match_id> \
  -H "Authorization: Bearer $TOKEN"
```

重点观察：`eligible_for_heartbeat` 与 `rule_checks`。

5) Heartbeat 确认

```bash
curl -X POST http://localhost:8000/api/v1/decision/<match_id>/heartbeat \
  -H "Authorization: Bearer $TOKEN"
```

双方都确认后，状态会变成 `heartbeat`。

6) 聊天建议

```bash
curl -X POST http://localhost:8000/api/v1/chat/suggest \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"match_id":<match_id>,"user_message":"我想邀请对方周末见面。"}'
```

7) 流式辅导（SSE）

```bash
curl "http://localhost:8000/api/v1/chat/stream?match_id=<match_id>&token=$TOKEN&prompt=给我一个开场建议"
```

8) 材料上传与审核

- 上传：`POST /api/v1/verify/upload`（multipart）
- 审核：`PATCH /api/v1/verify/{doc_id}/review`，header 带 `X-Admin-Key`

---

## 7. 前端演示说明

- 前端默认访问 `http://localhost:8000/api/v1`
- 页面提供快速切换测试用户（header 区域，默认 `101~105`）
- 推荐演示顺序：Onboarding -> Matches -> Chat -> Decision -> Verify

---

## 8. 常用命令

```bash
./start.sh             # 一键启动前后端全栈（幂等）
./start-backend.sh     # 仅启动后端（Docker + uvicorn）
START_NGROK=1 ./start-backend.sh  # 后端 + ngrok 公网隧道
./stop.sh              # 停止所有服务

make up                # 仅启动 docker 服务（含 backend 容器）
make down              # 停止服务
make logs              # 查看容器日志

make backend-install   # 建立 .venv 并安装后端依赖
make backend-run       # 本地直接启动后端
make backend-seed      # 注入演示数据
make backend-smoke     # 端到端烟雾测试

make frontend-install  # 安装前端依赖
make frontend-dev      # 启动前端开发服务器

make check             # 前后端 lint/test/build/typecheck
```

---

## 9. 已知约束与扩展建议

- 当前 `admin review` 用 `X-Admin-Key`，适合 MVP，不适合生产
- 若 LLM 不可用会影响 onboarding 真实分析，演示前请确认 Qwen 配置可用
- 目前是单体服务架构，后续可按流量把匹配、聊天、审核拆分
- 可继续增强：权重在线配置、A/B 实验、行为反馈闭环训练

---

如果你要做对外演示，建议直接执行：

```bash
./start.sh
```

脚本会自动完成所有准备工作，完成后前端页面和 API 流程均处于可演示状态。
