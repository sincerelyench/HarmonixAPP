# 连接器与记忆（ha2 web）

## 目标
- 支持外部连接器目录：国内版（飞书、钉钉、腾讯文档、邮箱）与国际版（Google、Notion、GitHub）。
- 两条积累记忆的路径：
  1. **连接器授权**：用户按范围授权后，仅导入该范围的最小化摘要；
  2. **日常对话**：从用户原话确定性抽取偏好 / 关注点 / 近况。
- **渐进式授权**：初始全部未授权；只有当某条消息真正需要某项信息时才请求该范围权限；可逐项批准、拒绝、撤回。
- 硬边界沿用 Personal Agent：记忆只影响方案、措辞与优先级，**不产生任何行动授权**，不得据此改匹配状态或自行放行代办；未授权范围不得读取或编造。

## 目录与范围（scope）
| 版本 | 连接器 | 范围 |
| --- | --- | --- |
| 国内版 (`cn`) | 飞书 `feishu` | `calendar` 日历与日程 / `docs` 云文档 / `messages` 消息与群聊摘要 |
| 国内版 (`cn`) | 钉钉 `dingtalk` | `calendar` / `docs` 文档与待办 / `messages` 消息摘要 |
| 国内版 (`cn`) | 腾讯文档 `tencent_docs` | `docs` 在线文档 / `sheets` 在线表格 |
| 国内版 (`cn`) | 邮箱 `email` | `mail` 邮件摘要 / `calendar` 日程邀请 |
| 国际版 (`intl`) | Google `google` | `calendar` / `gmail` / `drive` |
| 国际版 (`intl`) | Notion `notion` | `pages` 页面与笔记 / `tasks` 数据库与任务 |
| 国际版 (`intl`) | GitHub `github` | `repos` 仓库活动 / `issues` Issue 与 PR |

目录与类型定义在 `projects/src/lib/connectors.ts`（`CONNECTOR_CATALOG`、`findScope`、`buildMemoryBrief` 等）。

## 状态模型
- 范围状态：`not_requested`（未请求）→ `pending`（待审批）→ `granted`（已授权）/ `denied`（已拒绝）/ `revoked`（已撤回）。
- 用户拒绝或撤回后，聊天里**不再自动重复请求**（不打扰）；可在设置页重新授权。
- 撤回某个连接器范围授权时，同时删除 `ha2_memory_items` 中 `source='connector'` 且匹配该 `connector_id + scope_id` 的记忆。
- 版本切换只改变展示目录，不会清空另一版本已授权的范围（可切回后撤回）。

## 持久化（ha2 Postgres，均随 `ensureHa2Schema` 建表）
- `ha2_connector_settings(user_id PK, region)` — 当前目录版本（默认 `cn`）。
- `ha2_connector_scopes(user_id, connector_id, scope_id PK, status, reason, requested_at, decided_at, granted_at, revoked_at, updated_at)` — 逐范围授权状态。
- `ha2_memory_items(id PK, user_id, source, connector_id, scope_id, kind, content, confirmed, created_at, updated_at)` — 统一记忆列表；`source ∈ connector | conversation | manual`，`kind ∈ preference | focus | context | skill`；同一用户同来源/同范围/同类型/同内容去重。

## API 契约
### 连接器
- `GET /api/connectors` → `{region, regions, connectors[], pending[], memoryCounts, privacyNote, boundary}`
  - `connectors` 含两个版本的完整目录与各 scope 状态、`configured`（服务端 OAuth 环境变量是否齐全）。
- `PUT /api/connectors` `{region: "cn" | "intl"}` → `{region}`。
- `POST /api/connectors/request`
  - `{text}`：按当前版本确定性检测该消息是否真正需要某范围（`detectConnectorNeed`）；无需则 `{request: null}`；已授权则 `{request:null, alreadyGranted:true}`；已拒绝/撤回则 `{request:null, suppressed:true}`（不打扰）；否则创建/返回 `pending` 请求。
  - `{connectorId, scopeId, reason?}`：显式请求；连接器不属于当前版本返回 409 `region_mismatch`。
- `POST /api/connectors/decide` `{connectorId, scopeId, decision: "grant" | "deny" | "revoke"}` → `{scope, configured, removedMemory, note}`；`revoke` 清理该范围连接器记忆。
- `POST /api/connectors/sync`（仅服务端内部调用，`x-ha2-internal` 校验）
  - body `{userId, connectorId, scopeId, items:[{kind?, content}]}`；
  - 必须先满足：该用户该范围 `status='granted'`，否则 403 `scope_not_granted`；
  - 服务端未配置该连接器 OAuth 凭证则 503 `connector_not_configured`；
  - 满足后写入 `source='connector'` 记忆（去重、过滤敏感内容）。当前仓库**没有任何连接器 OAuth 凭证配置**，因此真实同步尚未发生；只有按范围的授权记录与页面提示。

### 记忆
- `GET /api/memory` → `{items, counts, brief, boundary}`；`brief` 为确定性拼接的记忆上下文摘要。
- `POST /api/memory` `{items:[{kind, content}]}` 或 `{kind, content, source?}`；`source` 只允许 `conversation`（默认）或 `manual`，`connector` 返回 400（连接器记忆只能经授权范围同步写入）。
- `DELETE /api/memory?id=<id>` 撤回单条；`DELETE /api/memory?source=conversation|connector|manual|all` 撤回整类。

## 两条记忆路径的接线
1. **连接器路径**：用户在设置页或聊天按需弹卡中批准范围 → 记录授权 →（有真实 OAuth 凭证与服务端适配器后）内部同步按范围摘要写 `source='connector'` → 撤回授权时同步清理。
2. **日常对话路径**：`ai/page.tsx` 的 `sendMessage` 调用 `rememberConversationItems(text)`；`connector-memory.ts` 的 `extractConversationMemories` 只从用户第一人称明确表达里抽取（聚焦「最近/正在/准备/想要/关注…」，偏好「喜欢/讨厌/偏好…」，近况「平时/习惯/经常…」），排除疑问句与敏感内容（6 位以上数字、邮箱、URL、密码/验证码等）。
3. **聊天上下文**：发送前 `fetchMemoryBrief()` 拉取 `GET /api/memory` 的 `brief`，追加进系统提示；其中明确声明「未列出的连接器数据视为未授权，不得读取或编造；记忆不产生行动授权」。失败不阻塞聊天。
4. **界面**：设置页新增「连接器与记忆」折叠区（`components/connector-panel.tsx`）：版本切换、连接器范围授权/拒绝/撤回、未配置 OAuth 的诚实提示、待审批请求、记忆列表与逐条/整类撤回、手动补充一条。聊天输入框上方在需要时展示按需授权卡片（允许该范围 / 暂不允许）。

## 环境变量（真实 OAuth / 同步所需，当前均未配置）
- 飞书：`FEISHU_APP_ID`、`FEISHU_APP_SECRET`
- 钉钉：`DINGTALK_CLIENT_ID`、`DINGTALK_CLIENT_SECRET`
- 腾讯文档：`TENCENT_DOCS_CLIENT_ID`、`TENCENT_DOCS_CLIENT_SECRET`
- 邮箱：`EMAIL_OAUTH_CLIENT_ID`、`EMAIL_OAUTH_CLIENT_SECRET`
- Google：`GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`
- Notion：`NOTION_CLIENT_ID`、`NOTION_CLIENT_SECRET`
- GitHub：`GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET`

未配置时：可记录用户的授权/拒绝/撤回选择，页面明确显示「未配置 OAuth」；`/api/connectors/sync` 返回 503，不会伪造已连接或假数据。

## 边界
- 不做打分、不排序、不改 `pending → mutual → heartbeat → closed`；不改匹配/档案状态。
- 只存最小化摘要，不存完整聊天记录 / 邮件正文 / 文件内容；服务端在写入前过滤敏感内容。
- 所有记忆可查看、可撤回；撤回连接器范围会连带清理对应连接器记忆。
