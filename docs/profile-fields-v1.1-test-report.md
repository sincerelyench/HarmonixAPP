# 成长与匹配 / 字段级画像覆盖 V1.1 — 测试报告

- 分支：`feat/onboarding-v1.1-profile-fields`
- 范围：`projects/`（Next.js，ha2）+ `backend/`（FastAPI）同时实现
- 迁移：`backend/alembic/versions/0004_profile_fields_v1_1.py`、`backend/app/db/schema.sql`、`projects/src/lib/db.ts`
  - 仅新增表/列（additive），支持回滚迁移；未改动生产 `/ha2`（15000）与 `/opt/harmonix-ha2`
  - 预览部署：`/opt/harmonix-ha2-next`（`harmonix-ha2-next.service`，127.0.0.1:15001，`/ha2-next`）
  - 部署前备份：`/opt/harmonix-ha2-next-backup-20261219013359.tar.gz` 及本次部署前自动备份

## 1. 交付能力

- 6 个入口话题（`movie_role / work / relationship / family / ...`），入口话题约束后续追问不跳回年龄学历
- 32 组 100 个核心细分字段 + 2 个可选字段（`assets_debt`、`mortgage`），共 102 字段
- 字段状态：`unknown | candidate | confirmed | disputed | skipped | not_applicable`
- 持久化：字段值/状态、`source_type`、`evidence_turn_ids`、`consent_scope`、`visibility`、字段事件、跨会话状态（`entry_key/current_field_key/last_turn_id/safety_flags/coverage_snapshot/prompt_version`）
- 结构化输出契约：顶层 6 字段全必填、禁止额外字段；服务端校验失败重试一次，仍失败仅返回自然对话、不写画像
- 输入契约 7 键：`user_id, session_id, 当前消息, 近期对话, 画像摘要, 覆盖状态, 用户授权`
- 推断守卫：禁止职业→收入、学校→家庭经济、年龄→生育意愿等；拒答后保持 `skipped` 且不自动补全
- 证据绑定：D/D+C/C_derived 的 `evidence_turn_ids` 由服务端强制绑定到真实当前 `turn_id`，不信任模型自造 id
- 授权：`onboarding / matching / ai_coaching` 范围开关，撤回 `matching` 后匹配可用字段立即为空
- 匹配安全上下文：仅 `confirmed` + 用户授权含 `matching` + 字段 `consent_scope` 含 `matching` + 非 `private`；不输出原始故事/证据；`unknown` 不计为冲突
- LLM 仅做提取/解释/对话，不做匹配打分、排序、状态流转；保留 `pending -> mutual -> heartbeat -> closed`

## 2. 自动化验证结果

| 项目 | 命令 | 结果 |
| --- | --- | --- |
| Backend 全量 | `.venv/bin/python -m pytest -q` | **2855 passed, 1 warning** |
| Backend V1.1 | `.venv/bin/python -m pytest tests/test_profile_fields_v1_1.py -q` | **21 passed** |
| Backend Ruff | `.venv/bin/python -m ruff check`（V1.1 文件） | **All checks passed** |
| Projects 类型检查 | `pnpm ts-check` | **通过** |
| Projects V1.1 | `node_modules/.bin/tsx --test tests/profile-fields-v1_1.test.ts` | **24 passed** |
| Projects ESLint | `eslint --quiet`（本次新增/修改文件） | **通过** |
| Projects 构建 | `NEXT_PUBLIC_BASE_PATH=/ha2-next pnpm next build` + `tsup` | **通过** |

说明：`eslint . --quiet` 在仓库既有旧文件（miniprogram/spa/onboarding-flow 等）存在与本需求无关的存量错误，本次新增/修改文件均通过。

## 3. 验收用例 A–G

| 用例 | 验证方式 | 结果 |
| --- | --- | --- |
| A 电影角色入口 | 单元测试 + 预览真实 LLM：入口 `movie_role` 后下一问为 `self_description` 具体行为，`entry_key` 保持 `movie_role`，不跳年龄学历 | 通过 |
| B 无恋爱经历 | 单元测试 + 预览：`relationship_count` 记录，`relationship_durations/breakup_reason/lessons_learned` 置 `not_applicable`，`next_action=alt_topic`，转向相处偏好 | 通过 |
| C 「我很成熟」 | 单元测试 + 预览：不生成 confirmed 成熟标签，`next_action=follow_up_example` 追问具体实例，字段仅为 `candidate` | 通过 |
| D 拒绝收入 | 单元测试 + 预览：`personal_income` 为 `skipped`，下一问不重复收入，后续轮次不自动补全 | 通过 |
| E 纠正画像 | 单元测试 + 预览：`correct` 后值更新，旧推断 `disputed`，`matchable` 只返回新值 | 通过 |
| F 婚育意愿不重复 | 单元测试 + 预览：`children_intent/marriage_intent/marriage_timeline` confirmed 后下一问不再询问 | 通过 |
| G 匹配解释安全 | 单元测试 + 预览：`matchable` 不含 `evidence_text/evidence_turn_ids`；`private`/未确认/未授权字段不可用；`unknown` 字段不作为冲突 | 通过 |

其他覆盖：单轮多字段（城市/租房/定居/家务/财务一次抽取）、家庭收入不串入个人收入、安全标记丢弃全部写入、校验失败重试一次、授权关闭不调用 LLM 不写库、跨会话覆盖恢复、结构化输出 6 字段契约与额外字段拒绝、字段级 PATCH/DELETE、删除全部画像。

## 4. 预览体验

- 地址：`https://harmonix.8.216.32.52.sslip.io/ha2-next/profile-fields`
- 登录后也可从「我的 → 画像覆盖 V1.1 体验」进入（预览环境 `/ha2-next`）
- 测试账号：`qoder_test_20261218@example.com` / `Test2026!`
- 页面能力：入口话题选择、A/B/C/D/F 预设脚本、单轮多字段示例、对话与结构化输出查看、字段覆盖矩阵（确认/纠正/跳过/删除）、授权开关与撤回 matching、删除全部、`matchable` 预览、最近字段事件
- 已确认预览页面返回 200，API 矩阵返回 `version=v1.1, total_fields=102, required_fields=100, optional_fields=2, topics=6`
- 预览测试账号数据已清理为空白档案，授权恢复默认（全部 scope 开启、AI 处理开启）


## 5. 首次登录沉浸式引导（追加）

- 新增 `/onboarding`：登录/注册后、主界面之前全屏沉浸式「婚恋档案」机器人对话，包含产品介绍、自我发现引导、信心建立文案、入口话题芯片与 V1.1 字段级对话。
- 完成或跳过写入 `ha2_users.profile.onboarding_v11_completed_at`（additive JSONB，无需迁移），本地按用户兜底；完成后进入 `/ai`，未完成访问 `/ai` 会回到 `/onboarding`。
- 预览验证：`/ha2-next/onboarding` 200；入口话题返回 6 个；真实 turn `applied=true`；`POST /api/onboarding/complete` 成功写入并可由 session 读回。
- 首次对话精确开场：「比起你的条件，我们更想知道你是谁。不如从一个你愿意聊的话题开始。」
- 四个入口话题 A 心动与审美（默认）/ B 过去与遗憾 / C 未来生活 / D 被理解的瞬间，及「我想聊别的」「暂时跳过」；每轮先回应用户再追问、只问一个核心问题；首次对话避免直接询问收入/房车/父母职业。
- 首次引导可选择信息获取风格：「柔和」（自然对话 + 四入口，开场后按婚恋档案 V1.1 全部字段/8 大方面自然推进，不再局限于入口话题字段）或「高效」（按 8 个维度直截了当提问，每维 4 题，跳过寒暄：个人背景 / 家庭环境 / 成长经历 / 情感经历 / 性格与沟通 / 生活方式 / 婚恋规划 / 伴侣期待；不用心动审美等话题包装）。选择写入 `ha2_users.profile.onboarding_v11_style`。对话中（含主 bot「自我发现」）可随时切换「柔和 / 高效」，并按用户会话记住。
- 新增路由与文案测试 `projects/tests/immersive-onboarding.test.ts`（4 passed）。
