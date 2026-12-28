# AI 工作流自主执行与验证机制复盘（HarmonixAPP / ha2 Next）

日期：2026-12-28

目标：以 Lauren Tan（@poteto）视频/访谈中的 Agent 自主方法论为基线，结合仓库可访问的历史文档、48 条
`docs/agent-error-prevention.md` 失败模式、Git 历史、CI/脚本、测试报告和本次会话的往返纠正记录，找出依赖人工监督、
验收和反复纠错的环节，按自动化收益排序，并为每个环节设计「自主执行 → 结果验证 → 错误修复 → 重新验证」闭环。

> 说明：本报告只使用可核验的仓库证据与已获取视频资料；对传播帖中未经原话核实的数字（如「1% 产出」「Chief of Staff
> + 3 managers + 16 workers」等）不作为结论依据。

---

## 1. 结论摘要

当前最大的瓶颈不是 Agent 写代码速度，而是**验证、部署后确认、纠错复利和真实交互验收**仍主要靠人：

1. **最优先：ha2 Next 的自动回归门禁缺失。** CI 原来只覆盖 `frontend/` 与 `backend/`；`projects/` 有
   `ts-check`、`lint:build`、`validate`，但没有 `test` 脚本，两个已有测试也未接入 CI。已补 `pnpm test`、
   `projects/scripts/verify.sh`、CI `ha2-next` job，并新增 7 条测试（6 条静态/行为守卫 + 1 条路由行为测试）。
2. **第二优先：部署与部署后验证仍靠人工记步骤。** 之前经历过 `.next` 替换中重启导致 5xx、systemd DB 指向
   Docker DNS、只读 deploy key、PAT 粘贴到聊天等问题。已补只读部署 smoke `projects/scripts/verify-deploy.sh`
   和部署/回滚 skill；真正的写操作部署仍保留人类确认。
3. **第三优先：每次纠正没有稳定变成自动检查。** 48 条 mistake 很多仍是散文规则，Agent 每次靠人记忆和 token
   重读。需要强制执行 `/correct`：架构/数据结构 > 类型/lint/CI/测试 > skill/规则 > 人工 review。
4. **第四优先：历史上下文加载成本高。** L1/L2 + error playbook + onboarding demo 约 1700 行、48 条 mistake；
   已把「读什么、跑什么、看什么证据、失败怎么修」固化为 `harmonix-ha2-verify`、`harmonix-ha2-deploy`、
   `harmonix-error-to-check` 三个 skill。
5. **仍不能完全自治的高价值环节：** 真实浏览器/手机视觉与交互验收、真实 Doubao/WeChat/COS/OAuth 端到端、
   生产数据清理、PR 合并/发布决策、产品文案与视觉品味。这些需要外部凭证、真机或人类授权，不能假装验证。

---

## 2. 方法论基线（视频 → 可执行原则）

| 视频/Lauren Tan 原则 | 对本项目的含义 |
| --- | --- |
| 信任阶梯不可跳级：微操 → meat proxy → 验证技能 → 环境 → 自主合并 | 先让 Agent 能自己跑验证并留下证据，再谈多 Agent / 自动合并 |
| 验证技能 = CLI + Feature Map | 需要可重复脚本 + 用户视角的功能地图，不是写更多提示词 |
| 确定性部分写脚本，判断留给 Agent | 测试、类型检查、构建、HTTP smoke、配置守卫全部脚本化 |
| 证据优先 | 「修好了」不够，要报失败测试/通过测试、构建结果、smoke 输出、必要的前后截图 |
| 错误信息告诉 Agent 下一步 | 脚本失败要指出文件/命令/修复动作；不吞错、不静默 fallback |
| 纠错层级：架构 > lint/CI > skill/规则 > 人工 review | 用户每纠正一次，问「这个问题下次能不能被自动挡住？」 |
| 观察到的失败模式全部变技能，并做 eval/盲测 | 将重复流程沉淀为 skill；skill 本身也要用真实任务验证有效性 |
| 外环 triage/监控、内环协调/委派、PR 原子化 | 先做单任务自主闭环；多 Agent 蜂群在本项目暂不引入，避免 slop PR |
| 关键点可叫停（stop the line） | 构建失败、部署 smoke 失败、需要生产删除/合并时明确停止并转人工 |

---

## 3. 当前工作流证据盘点

- **失败模式历史：** `docs/agent-error-prevention.md` 有 48 条 Mistake 条目，涵盖 AI 假 fallback、部署时
  `.next` 半替换、Doubao 模型/思考参数、TTS speaker 映射、ASR 重复、SSE UTF-8、移动端 composer 消失、
  无 demo 账号回归、单心动对象、iOS localhost、Coze SDK external 等。
- **近期迭代特征：** 2026-12-01 至 2026-12-28 共 93 个提交，其中 32 个 `fix`、11 个 `style`；说明大量时间
  花在需求修正、视觉/交互纠偏和回归上。
- **CI 现状（改前）：** `.github/workflows/ci.yml` 只有 `frontend/` 与 `backend/` 两个 job；`projects/`、
  `projects/spa/`、`projects/miniprogram/`、`ios/` 未覆盖。`docs/verification.md` 也明确写着 smoke 不覆盖
  ha2 Next。
- **测试现状（改前）：** `projects/tests/immersive-onboarding.test.ts`、`profile-fields-v1_1.test.ts` 已存在，
  但 `projects/package.json` 没有 `test` 脚本，CI 不跑；`pnpm lint:build` 存在 15 个存量错误，不能作为全量门禁。
- **部署现状：** 预览 `/opt/harmonix-ha2-next`、systemd `harmonix-ha2-next`、端口 15001、basePath
  `/ha2-next`；构建/重启/页面 smoke/测试数据清理此前多为手工命令，且发生过构建未完成就重启、测试数据库行手工清理、
  GitHub deploy key 只读、PAT 出现在聊天记录等事故。
- **典型人工纠错：** onboarding 完成后应先直接进入「自我发现」bot 继续讨论，而不是回到 bot 列表；这类验收
  依赖用户截图/口头纠正，之后才补路由函数和测试。
- **Skills 现状（改前）：** `.opencode/skills/` 只有 5 个面向根 Harmonix 工程的 skill（backend/database/
  frontend/LLM/matching），没有覆盖 ha2 Next 验证/部署/纠错自动化的 skill。

---

## 4. 依赖人工的环节与自动化收益排序

排序依据：发生频次 × 单次人工耗时 × 错误代价 ÷ 自动化实现成本；结合最近 30 天提交结构判断。

| 排名 | 环节 | 当前人工点 | 自动化收益 | 本任务落地 |
| --- | --- | --- | --- | --- |
| 1 | 改动后回归门禁 | 手动记 `ts-check`/测试/构建，测试未接 CI | **极高**：每次改动都省，直接阻止回归 | `pnpm test`、`projects/scripts/verify.sh`、CI `ha2-next` |
| 2 | 构建/部署/重启/部署后 smoke | 手工同步、记构建顺序、重启、curl、看日志 | **极高**：部署事故代价大，重复频率高 | 只读 smoke 脚本 + deploy skill；写部署仍人工确认 |
| 3 | 重复错误转化为检查 | 48 条 mistake 靠人读和记忆，复发后靠 review | **高**：一次编码长期受益，减少重复纠正 | `agent-guardrails.test.ts` + `harmonix-error-to-check` |
| 4 | 改动前上下文装载 | 每次顺序读多份长文档、翻历史约定 | **中高**：省 token、减少漏读规则 | 验证/部署 skill 内置读序与 Feature Map |
| 5 | 浏览器/真机 UI 与视觉验收 | 用户截图指出问题，Agent 无法自己看页面 | **高**：但需 Playwright/真机/浏览器工具，成本较高 | 本任务未假装自动化；列入下一步 |
| 6 | 真实外部服务端到端 + 测试数据清理 | 真实 Doubao/DB/微信/OAuth 手工验证、手工 SQL 清理 | **中高**：依赖凭证与授权，风险高 | 明确边界与受控清理流程；清理需人工批准 |
| 7 | 文档同步与发布证据 | 手动判断改哪份 docs、手动写验证结果 | **中**：容易漏，但规则难完全机器化 | 将 docs 更新纳入技能闭环；不自动改产品语义 |
| 8 | PR/CI 检查/合并/凭证 | 查 CI、写 PR、处理 deploy key/PAT | **中**：可自动查状态和建 draft PR；合并/凭证需人 | 明确人工决策边界；不自动合并 PR #83 |
| 9 | 产品需求/文案/视觉品味/范围决策 | 用户解释目标、纠正文案和交互 | **低（不应完全自动化）** | 保留人类决策；Agent 只复述、给方案、做证据 |

---

## 5. 逐环节闭环设计

### 5.1 回归门禁（排名 1）

- **自主执行：** Agent 完成修改后直接运行 `bash projects/scripts/verify.sh`（内部 `pnpm test` + `pnpm ts-check`）；
  涉及路由/配置/依赖时再跑 `next build` + `tsup`；涉及 backend 时跑 `make verify`。CI 对每次 push/PR 自动执行
  `ha2-next` job。
- **结果验证：** 输出测试通过数、ts-check 退出码、构建退出码；任何非零即失败，不凭代码阅读判断。
- **错误修复：** 读取第一个真实错误，区分类型/构建/行为/配置；行为问题先补测试再修最小代码；配置问题回到架构契约
  （如 `serverExternalPackages`）。
- **重新验证：** 修复后重跑**完整**门禁，不只跑失败用例；若行为变化同步 docs 和 Feature Map。
- **停止条件：** 需要真实外部凭证、真机或影响共享环境时，报告缺口并转人工，不伪造通过。

### 5.2 构建/部署/重启/部署后 smoke（排名 2）

- **自主执行：** 在人类确认部署目标后，Agent 按 `harmonix-ha2-deploy`：记录 commit/范围 → 备份旧运行产物 →
  在生产型环境变量下先完成 `next build` 和 `tsup` → 再 `systemctl restart harmonix-ha2-next` →
  `systemctl is-active` → 跑只读 `verify-deploy.sh`。
- **结果验证：** 检查 `/`、`/onboarding`、`/ai`、`/register`、`/login`、`/api/auth/session` 状态与错误文案；
  检查 journal 无 ENOENT/5xx/hydration；必要时做受控真实链路验证并留证据（状态、响应、截图/录屏）。
- **错误修复：** 构建失败不重启；重启失败/服务 inactive/smoke 失败即 stop the line，查看日志并修复或回滚到备份；
  外部 provider 失败明确报错，不加假 fallback。
- **重新验证：** 重新构建/重启后重跑 smoke 和改动路径验证；测试数据清理只按本次明确 id/邮箱谓词执行并输出
  rowCount。
- **人类决策：** 共享环境部署需授权；生产数据删除、回滚、大范围迁移需人类确认；禁止把 token/cookie 写进日志/聊天。

### 5.3 重复错误 → 自动检查（排名 3）

- **自主执行：** 用户纠正或 bug 复发时，按 `harmonix-error-to-check` 记录到 `agent-error-prevention.md`，
  从左到右选择最强约束：架构/数据结构 → 类型/lint/测试/CI → skill/规则 → 人工 review；在
  `projects/tests/` 加行为测试或静态守卫，必要时扩展 `verify.sh`/CI。
- **结果验证：** 尽量先复现失败，再让测试/脚本通过；运行 `verify.sh` 和必要构建；在报告中给出测试名和退出状态。
- **错误修复：** 守卫失败说明修复不完整或测试过脆；改用稳定导出/行为断言，不通过注释或假数据绕过。
- **重新验证：** 全量门禁 + 关联文档/Feature Map 更新；后续同类问题应被 CI 拦截而不是再次依赖截图纠错。

### 5.4 改动前上下文装载（排名 4）

- **自主执行：** 任务开始按固定顺序读取 error playbook → L1 → L2 → onboarding（如相关），再读 skill 的 Feature Map
  和验证命令，随后只读任务相关源码。
- **结果验证：** 在计划/最终回复中显式列出约束（确定性边界、无 demo 账号、产品文案、部署路径等）和将运行的检查。
- **错误修复：** 发现 docs 与代码冲突时先更新 docs 或记录例外；不凭记忆猜历史规则。
- **重新验证：** 改动后把新发现补回 skill/Feature Map/error playbook，下一任务自动受益。

### 5.5 浏览器/真机 UI 与视觉验收（排名 5，未完全自动化）

- **自主执行（可做部分）：** 用可用的浏览器/截图工具打开本地或预览 URL，执行关键路径并保存截图/控制台错误；
  若环境没有浏览器/真机，Agent 只能跑静态/单测并明确说明未做视觉验收。
- **结果验证：** 对照用户视角检查：页面跳转目标、按钮可见性、移动端 composer/键盘、加载态/错误态、无 console error。
- **错误修复：** 先以最小复现确认问题，再修组件；把可测试的交互逻辑抽成纯函数/单测。
- **重新验证：** 重跑单测 + 构建 + 截图对比；仍无法自动判断的视觉品味交人类。
- **现状限制：** 当前仓库没有接入 Playwright/浏览器 E2E 或云端 computer use，不能声称完成全 UI 自动验收。

### 5.6 外部服务端到端 + 测试数据清理（排名 6）

- **自主执行：** 使用测试账号/受控会话走真实 API，记录请求状态、关键响应字段和数据库行 id；凭证从环境/密钥管理读取。
- **结果验证：** 必须看到真实 provider 响应或明确错误码；无凭证时标记"未验证"，不用 fake/mock 冒充真实链路。
- **错误修复：** provider 错误按具体错误（401/404/503/超时）定位；不静默降级关键路径。
- **重新验证：** 修复后重跑同一路径；清理仅删除本次创建的精确行并输出 rowCount；生产删除需人类批准。

### 5.7 文档同步与发布证据（排名 7）

- **自主执行：** 行为变化时由 Agent 找到对应 `docs/`（L1/L2/onboarding-demo/verification/connectors 等）同步更新；
  在 PR/最终回复写「改了什么、跑了什么、结果如何、没跑什么及原因」。
- **结果验证：** 用 grep 检查关键路由/状态/文案在代码与 docs 一致；运行测试/构建；不把未运行说成通过。
- **错误修复：** 文档与实现冲突时以产品规则和代码事实为准，先明确差异再改。
- **重新验证：** 更新后的文档进入下次上下文读取，减少后续误解。

### 5.8 PR/CI 检查/合并/凭证（排名 8）

- **自主执行：** Agent 可检查 PR CI 状态、生成/更新说明、列出风险和未验证项；在授权范围内创建分支/提交/PR。
- **结果验证：** 确认 CI 绿、diff 仅含本任务、无敏感文件；本地验证记录与 PR 描述一致。
- **错误修复：** CI 失败按日志定位修复；凭证错误（只读 key、token 失效）停止并说明所需权限，不伪造推送成功。
- **重新验证：** push 后重查 CI；合并/发布由人类决定（当前 PR #83 仍 open，合并需用户确认）。
- **安全提醒：** 之前 PAT 曾出现在聊天中，建议撤销/轮换并改用凭据管理器或 SSH key；不要继续复用暴露 token。

### 5.9 产品需求/文案/视觉/范围决策（排名 9，人类保留）

- **自主执行：** Agent 先用自己的话复述目标与验收标准，列出可选项和影响，再按已确认方案执行。
- **结果验证：** 用截图/行为证据说明实现符合确认的方案；不替用户决定产品定位、文案语气、付费/隐私承诺。
- **错误修复：** 需求变更时更新验收标准和相关 docs，再改代码。
- **重新验证：** 人类确认最终体验；Agent 负责把确认结果沉淀到 docs/skill 防止下一轮漂移。

---

## 6. 本次已落地的 Skills 与自动检查

### Skills（`.opencode/skills/`）

- `harmonix-ha2-verify/SKILL.md`
  - 强制上下文读序、ha2 Feature Map、`bash projects/scripts/verify.sh`、生产级构建命令、证据格式、失败修复闭环。
- `harmonix-ha2-deploy/SKILL.md`
  - 预览环境目标、部署前置条件、构建先于重启、备份、重启确认、只读 smoke、回滚与测试数据清理边界。
- `harmonix-error-to-check/SKILL.md`
  - 把纠错按「架构 > 类型/lint/测试/CI > skill/规则 > 人工 review」转成持久守卫，并验证守卫确实能拦住问题。

### 自动检查与脚本

- `projects/package.json`
  - 新增 `test`（`tsx --test tests/*.test.ts`）与 `verify`（`bash ./scripts/verify.sh`）。
- `projects/scripts/verify.sh`
  - 本地确定性门禁：全部 ha2 单测/不变量测试 + `ts-check`。
- `projects/scripts/verify-deploy.sh`
  - 只读部署 smoke：检查 `/`、`/onboarding`、`/ai`、`/register`、`/login`、`/api/auth/session`；
    不调用 `/api/auth/guest`，不创建测试数据。
- `projects/tests/immersive-onboarding.test.ts`
  - 新增 `getOnboardingContinueRoute` 行为测试：完成引导 → `/ai?mode=archive`，未完成 → `/onboarding`。
- `projects/tests/agent-guardrails.test.ts`
  - 守卫本轮及历史高频错误：
    - onboarding 完成必须 `window.location.replace(withBasePath("/ai?mode=archive"))`，登录/注册访客走 continuation route；
    - 访客 chat 保留「体验模式 · 注册后保存你的记录」与注册入口；
    - archive 进度保持 24 probes；
    - Doubao jupiter→uranus 映射、性别反向默认、浏览器 TTS fallback 默认关闭；
    - `next.config.ts` 保留 Coze SDK `serverExternalPackages`；
    - ha2 小程序 appid 非占位符、`tabBar.list` 页面都存在。
- `.github/workflows/ci.yml`
  - 新增 `ha2-next` job：pnpm install → `pnpm test` → `pnpm ts-check` → production `next build` → tsup bundle。

### 本次实际运行的验证

> 以下均为本次实际执行结果；未运行的验证在下文明确标注。

- `bash projects/scripts/verify.sh`：**通过**（35 tests pass，`ts-check` 通过）。
- `NEXT_PUBLIC_BASE_PATH=/ha2-next COZE_PROJECT_ENV=PROD pnpm exec next build`：**通过**（Next 16.1.1 编译/收集页面数据/静态生成完成）。
- `pnpm exec tsup src/server.ts ...`：**通过**（`dist/server.js` 生成）。
- `bash projects/scripts/verify-deploy.sh`（默认预览 URL）：**通过**（`/` 308、`/onboarding` 200、`/ai` 200、`/register` 200、`/login` 200、`/api/auth/session` 200）。
- `pnpm lint:build`：**未作为通过门禁**；当前有 15 个既有错误（`onboarding-flow.tsx`、`orbit-meet-scene.tsx`、`supabase-client.ts`），与本次新增内容无关，需单独清债。
- 真实浏览器/真机 UI、Doubao/WeChat/OAuth 真实链路、生产数据清理：**未在本任务执行**（需要外部凭证/设备/人类授权），不能声称已验证。

---

## 7. 自治边界清单

### 可以完全自主完成（在已授权仓库/工作区内）

- 读取 docs/历史/代码并复述约束与计划。
- 修改代码、补测试、更新相关 docs、运行 `pnpm verify`/构建、修复本地失败并重跑。
- 生成提交、分支、PR 描述、验证证据（已配置凭据时）；只读部署 smoke 与日志检查。
- 把新失败模式写入 error playbook 并新增自动检查（遵循现有确定性/隐私边界）。
- 在本地/测试环境创建并清理自己创建的测试数据（有精确 id/邮箱谓词）。

### 需要人类一次性授权后可半自动

- 部署到共享预览环境 `/opt/harmonix-ha2-next`（需 SSH/部署权限与明确确认）。
- 在 CI 上自动跑构建/测试（已通过 workflow 配置，但合并/发布仍由人决定）。
- 受控真实外部链路验证（需配置 Doubao/WeChat/COS/OAuth 凭证，且不得写入仓库/聊天）。
- 测试账号批量清理（需要审批 SQL 过滤条件并核对 rowCount）。

### 必须由人类决策（不能交给 Agent）

- 产品定位、文案语气、视觉风格、交互取舍、隐私/付费/退款承诺。
- 修改确定性边界（LLM 打分/排序/状态流转）、核心状态机语义、删除/重构大范围架构。
- 合并 PR、生产发布/回滚、删除生产数据、更改权限/密钥、对外发消息或调用有副作用的第三方服务。
- 视觉品味与真机体验的最终验收；无自动化证据时不能由 Agent 自称"完全符合"。

---

## 8. 下一步（按收益继续自动化）

1. **清理 ESLint 存量错误并把 `lint:build` 接入 CI**（或将 lint 按目录/增量文件设为门禁），避免类型修好了但
   React hooks/ref 规则仍靠人看。
2. **接入浏览器 E2E/截图证据**（Playwright 或可用的 computer-use 工具）：优先覆盖 onboarding → `/ai?mode=archive`、
   访客注册合并、移动端 composer/键盘、TTS/ASR 失败提示。
3. **补受控真实链路脚本**：用环境变量开关连接预览 API，创建临时账号/访客并精确清理；默认 fail-closed，不在无凭证时
   自动调用外部 provider。
4. **把 Feature Map 维护纳入日常**：每次用户可见流程变化都更新 `harmonix-ha2-verify` 的表格，避免验证 skill 过期。
5. **建立错误自动复利节奏**：每周从修复提交/用户纠正中挑重复模式，按纠错层级转为测试/lint/CI，而不是继续加长
   playbook。
