# 合拍 AI SPA（`/spa`）

新产品表面。品牌：**合拍 AI** · **Always-on personal 社交 agent**。与 ha2（`/ha2`）并行，共享 Harmonix FastAPI。

> 原 `docs/someone-spa.md` 已迁至此文件。

## 产品愿景

- Always-on Personal Agent：委托离开后常驻、随时换方向；事件推进；知识材料只影响方案、不产生授权。
- General Social：兴趣 / 搭子 / 招聘 / 生意 / 共事 / 恋爱等——**不是**婚恋咨询师。
- Grok 式 bot 列表：主 bot（内部 `archive`，默认名字「自我发现」、可自定义名称）为居中主小 icon；其余 bot（日常生活记录 / 理想对象 / 自定义等）平铺在下方「你新建的bot」分区（不再使用「更多助手」nested sub-bots）。底部两个 tab：「bot」→ 首页，第 2 个「合拍」→ `/match` 列表集；合拍不再作为 bot 行。日记优先加深理解，再按需求找人。
- 匹配语义：`pending → mutual → heartbeat → closed`；LLM 不打分。

## Personal Agents 硬边界（摘要）

- 客户端：输入 / 展示 / 收审批；不承载任务生命周期。
- 服务端：权威状态 + Router + Harness + Admission；`/ha/api/v1/personal-agent/*`。
- 知识材料（偏好 / 情景经验 / Skills）只影响方案，不产生授权。
- 上下文工程：Prefix Caching、Offloading、Fewer Later Summaries；上下文是派生物。
- Always-on：duty/task/run + action/attempt/wait；fencing；未知≠未发生；批准绑定不可变动作。

详见项目 Context：`docs/personal-agents-definition.md` / `docs/personal-agents-product.md`。

## SPA ↔ Harmonix

| 调用 | 路径（经 `/spa/api/hx`） |
|------|-------------------------|
| 登录 | `POST /auth/wx_login`（稳定 openid / WeChat） |
| 对话 | `POST /companion/chat` + `agent_brief`（含 PA 固定前缀+尾部） |
| 创建助手 | `POST /bots/invent` |
| 推荐人 | `GET /match/{user_id}` |
| PA 控制面 | `/personal-agent/*` |
| Bot 红/黄点 | `GET/POST /personal-agent/bot-status*`（Redis；spa `recommend` ↔ ha2 `match` 别名） |

### Bot 列表红点 / 黄点

- **红**：主动/系统推送未读（`last_proactive_at` > `last_seen_at`）
- **黄**：已打开未回复/未处理反馈（已读且 `last_replied_at` < `last_proactive_at`）
- 打开 bot/合拍：`POST …/seen`（红→黄）；回复或「知道了」：`POST …/replied`
- Demo：`POST …/ensure-demo` 给合拍塞一条兴趣提醒（不改 `pending→mutual→heartbeat→closed`）
- 客户端：`projects/spa/src/lib/bot-status.ts`、`projects/src/lib/bot-status.ts`（JWT 不可用时 localStorage 兜底）

## 路由

- `/spa/` — 首次进入显示双屏轨道欢迎（Meet fewer / Two lives；`localStorage spa_welcome_orbit_seen`）；欢迎后若尚未完成档案 onboard，进入 `/spa/bot/archive?onboard=1`；之后 bot 列表 + 红/黄点（首页不展示 PA 营销文案）  
- `/spa/bot/archive` — 主 bot（permanent primary，默认名字「自我发现」）：注册/欢迎后首落点；可随时「先去主页」；理解几轮后自动解锁后续 bot；对话区常驻话题芯片（四个入口话题 +「我想聊别的」+「暂时跳过」），随时可切换；进度条保留 `n/24`  
- `/spa/bot/diary` — 日常生活记录（松弛随手记：开心的事 / 不开心的事 / 随便记记，一个输入框，之后也可继续聊；经 `/companion/chat`；首页默认可见且固定不可删）  
- `/spa/profile` — 档案 + Personal Agent 控件面板（无硬约束/工程总结介绍块）  
- `/spa/match` — 推荐人（档案 onboard 完成后默认与档案同页可见，可带红点）  
- **合拍空状态**：说明单方匹配分高但双向未命中；「单方符合你要求的人：有 N 个」；点击展开查看原因（接 `GET /match/empty-insight`；无数据时诚实占位并标明）；入口「调整我的要求条件」（`/bot/ideal_girlfriend`）与「提升自己」（`/bot/self_improve`）。人设 social personal agent，非婚恋咨询师。  
- `/spa/api/hx/*` — 代理 FastAPI  

### 主 bot onboard → 简洁首页

- 状态：`localStorage spa_archive_onboard_v1`（`projects/spa/src/lib/home-bot-unlock.ts`）
- 流程：欢迎 → 主 bot chat（基本信息 → 难忘/刻骨铭心感情故事 → 生活习惯与其他）→ 跳过/理解几轮 → 主页，主 bot 作居中主入口，其余 bot 在「你新建的bot」，合拍在底部第 2 个 tab  

- 解锁：`archive` → `core` 首页壳（默认主 bot + 日常生活记录（合拍在底部 tab））；理想对象/预设/自定义经「+」添加；合拍可带红/黄点（既有 bot-status）  
- **默认可见 bot**：主 bot + **日常生活记录**（合拍在底部 tab）（`diary`，列表名「日常生活记录」，fixed）；理想对象（画像）经「+」添加（`ideal_girlfriend`；长相/身材用真实异性 Unsplash 样本 + 性格等文字举例；性别来自 `/user/me` 或演示账号表；偏好写 `spa_ideal_partner_portrait_v1` + `someone_ideal_profile_v1`；上传参考图先本机预览 stub）
- **子 bot → 婚恋档案写回**：画像对比/描述、婚恋优先级/故事等录完一轮后写入 `archive_memory` + FastAPI `relationship-profile`；约 10s 后「你的」(`archive`) 会话主动：「我对你的了解又加深了，已经存到档案里。」（`lib/archive-sync.ts`；非 toast；不打分/不改状态）
- **渐进建 bot 提示**：你的(`archive`) 了解进度约 25% / 50% / 75%（实质用户回合 / 24）时，提示创建「婚恋优先级 → 婚恋故事」；75% 提示添加理想对象（画像）（`progressive-bot-tips`；不改匹配分/状态）  
- 人设：personal 社交 agent；恋爱是找人场景之一，**不是**婚恋咨询师  


### 欢迎 / 轨道动画

- 组件：`projects/spa/src/components/welcome-orbit.tsx` + `orbit-meet-scene.tsx`（视觉对齐 [someone-orbit-demo](https://someone-orbit-demo.adept-spoon-2203.chatgpt.site/)；品牌 **合拍 AI**，非 Someone）
- ha2 镜像：`projects/src/components/welcome-orbit.tsx` → onboarding `WelcomeStep` only。**返回登录**不再套 WelcomeOrbit / `ha2_login_welcome_seen`（登录只要凭据；常住城市仅注册与档案建设）
- 布局：桌面 welcome 为左右分栏（文案+CTA | 轨道）；移动端竖排（大标题 → 中文 lead → 轨道 → CTA）；meet 为居中 reveal（桌面轨道在上，移动端标题在上）
- Intro 大标题（Meet fewer. / Meet better.）须完整可见：用 `@container/welcome` 按**容器**宽度切分栏（勿只靠 viewport `md:`——login/spa 常包在 `max-w-lg` 里）；窄容器 `items-start` + `clamp(2.25rem,9cqi,3.5rem)` / 行高 ≥1.2，避免首行裁切与 orphan `fewer.`
- 色板：`#080b16` / `#b5a4f8` / `#8cbfff` / `#f5f7ff` / `#a5adc2`；薰衣草 pill CTA；左上绿色方块∗品牌标
- 无「一对一沟通 / Personal Agent 找幸福」营销长段；桌面底栏为 demo 同构三短句；避免婚恋咨询师 framing  


## 东京部署（协调者）

1. 部署 FastAPI（含 `/personal-agent`）并重启 `:18000`  
2. ha2：`/opt/harmonix-ha2`，`NEXT_PUBLIC_BASE_PATH=/ha2 pnpm build`，restart `:15000`  
3. spa：`/opt/harmonix-spa`，`NEXT_PUBLIC_BASE_PATH=/spa pnpm build`，restart `:15100`  
4. nginx 保持 `/ha2` 与 `/spa` 分离  
5. 验收 meta：`GET /ha/api/v1/personal-agent/meta`  

## 验证

- `pytest backend/tests/test_personal_agent_runtime.py backend/tests/test_personal_agent_alignment.py backend/tests/test_companion_service.py -q`  
- `cd projects/spa && pnpm ts-check`  
- 改契约时再 `make verify`  
