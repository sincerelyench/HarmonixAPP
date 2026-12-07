# ha2 WeChat Mini Program

Port of the `projects/` (ha2) Next.js app into a WeChat mini program package at `projects/miniprogram/`.

- Open **`projects/`** in 微信开发者工具 (`miniprogramRoot: miniprogram/`)。不要打开仓库根目录。
- Public `project.config.json` uses `touristappid`；真实 AppID 写在 `project.private.config.json`（与根包约定一致）。
- `app.json` 已声明 `plugins.WechatSI`（`wx069ba97219f66d99` @ `0.3.5`）供陪聊/倾听 **interim 流式字幕**。须用已在公众平台授权该插件的真实 AppID（`project.private.config.json`）打开；`touristappid` 未授权时会启动失败，可临时去掉 plugins 调试。
- API base (`projects/miniprogram/config.ts`):
  - **develop / trial / release 默认** `https://yqchen.blog/ha2/api`
  - **本机** `http://127.0.0.1:5001/api`（设置页「使用本机」或 `ha2_api_base`）
  - override: `wx.setStorageSync('ha2_api_base', ...)` 或「我的 → 设置」
  - 正式发布须在公众平台配置 request 合法域名 `yqchen.blog`。DevTools 走本机 HTTP 时勾选「不校验合法域名」。
  - 本机 `/api/llm/chat` 若 webpack 下 500（`__webpack_require__.add`）：`HA2_USE_TURBOPACK=1 pnpm dev`。
- Auth uses login/register `token` + Bearer / `X-Ha2-Session` (cookie still used by web).
- See `projects/miniprogram/README.md` for pages, gaps (no Doubao duplex), and demo login `111@111` / `111111`.

## 隐私合规（微信审核 · 邮箱）

- 登录/注册页必须勾选《用户服务协议》《隐私政策》后才可提交（邮箱登录名 / 注册邮箱在同意前不得提交）。
- 正文页：`pages/legal/legal?doc=terms|privacy`（包内富文本，审核不依赖外链）。
- 同意持久化：`wx.setStorageSync('harmonix_privacy_accepted', '1')`。
- 可选托管 HTML（网页/公众平台外链）：部署前端后 `https://yqchen.blog/ha/legal/terms.html` 与 `privacy.html`（源文件 `frontend/public/legal/`）。

## Onboarding / 完善档案

- Welcome is the short personal 社交 agent intro plus「我会陪你做的事」. Do not list the six facets or archive materials there.
- Chat + AI「完善档案」show the progress bar and `n/24` only. Do not list facet names or the three-pillar sentence under the bar. **First enter is 0% / 0/24** (coverage from user text only, not the assistant opening). Counting stays in `projects/src/lib/ai-tab.ts` → `utils/aiTab.ts`.
- 「我说完了 · 生成画像」is always visible in chat but only enabled when local `can_extract` (all 6 facets, or ≥4 facets, or ≥8 user turns). The progress fraction is detail probes `n/24`, not facets/6. Disabled copy:「再聊几轮后可生成画像（细节 n/24）」. Users can generate before 100%.
- Summary step renders structured cards（自我状态 / 性格标签 / 核心议题 / 成长点 / 理想对象 / 行动计划）— never dump raw JSON.
- 「确认并进入 AI」uses `POST /onboarding/save` (`action: finish`) + `POST /api/profile`. Generating the portrait already finishes that save (same session `id`, real messages, summary on `ha2_users.profile`) so leaving before confirm does not drop the transcript. Reopen loads `GET /onboarding/save?latest=1` or jumps to AI when the profile is non-empty. Demo user `111@111` is upserted into `ha2_users` so profile updates no longer 404/500.
- 提升计划 confirm seeds tasks from self shortfalls + ideal attraction traits (`derivePlanTasksFromLocalProfile`); 理想对象 tags support tap add / tap or × remove, grounded on archive ideal portrait.

## ASR / live caption

- Server `projects/src/app/api/asr` prefers Doubao `result.text` and must **not** also concatenate `utterances[].text` (that caused duplicated transcripts).
- Client `utils/asrText.ts` + `utils/voice.ts` also normalize exact 2× concatenations and ignore double `onStop` within 2s.
- `utils/liveSpeech.ts` + `utils/voice.ts`: WechatSI **短 chunk（~3s）** 累加上屏（`onRecognize` 在 0.3.5+ 常失效，勿只靠它）；空 `onStop.result` 时对该 chunk 文件走 `/asr`。插件不可用时 `RecorderManager` → `/api/asr` +「正在聆听…」。识别写入**对话用户气泡**（非单独 caption 条）。
- AI Tab mic（陪聊/倾听）still writes into the chat user bubble.
- Onboarding chat mic opens an immersive continuous session (full-screen, listen → reply → listen again, tap to interrupt). It does not drop back into the text composer. Committed turns still land on the same transcript. No Doubao realtime WS.
- Redeploy ha2 for the ASR route fix to take effect in production.

## Production ops note

- `harmonix-ha2.service` runs on the **host**, not inside Docker. `DATABASE_URL` / `REDIS_URL` must use `127.0.0.1` (published ports), not compose DNS names `postgres` / `redis`. Override: `/etc/systemd/system/harmonix-ha2.service.d/override.conf`.
- Deploy order: complete `pnpm build` so `.next/BUILD_ID` exists, **then** `systemctl restart harmonix-ha2`. Restarting mid-copy causes chat 5xx and mini program「暂时无法回复」.
- Chat failures do not block「我说完了 · 生成画像」(`POST /llm/summary` has a server FALLBACK).

### Host `8.216.53.29` (Tokyo CVM, shared with iPitch / Keel)

- App dir: `/opt/harmonix-ha2` · unit: `harmonix-ha2.service` · loopback `127.0.0.1:15000`
- nginx `location /ha2` in `/etc/nginx/conf.d/ipitch.conf` (must stay **before** iPitch `location /`)
- Postgres DB `ha2` (native, not Docker) · Redis `127.0.0.1:6379`
- Public URL：小程序默认 `https://yqchen.blog/ha2/api`；东京直连 `http://8.216.53.29/ha2/api`（nginx :80）；`:9000/ha2/api` 仍可用
- nginx `:9000`：`/ha2` → ha2 `:15000`；`/` → Keel `127.0.0.1:19000`（Keel 不再直接绑 `0.0.0.0:9000`）
- nginx `:80`：`/ha2` → ha2 `:15000`；`/ha/api/` → Harmonix FastAPI `:18000`；`/ha/` → 静态 `frontend/dist`；`/` → iPitch `127.0.0.1:8000`
- Harmonix FastAPI：`/opt/harmonix-ha` · unit `harmonix-backend.service` · loopback `127.0.0.1:18000` · DB `harmonix` · Redis db `1`
- Public `/ha`：`http://8.216.53.29/ha/` （Web）；`http://8.216.53.29/ha/api/v1` （API）；`:9000` 上同样挂了 `/ha` 与 `/ha/api/`
- Mini 默认走 `https://yqchen.blog/ha2/api`。本机：设置页「使用本机」
- Do not bind ha2 / Harmonix FastAPI to host `:8000` / `:9001` (iPitch / Caddy).

## TTS timbre

- iOS Doubao speakers only (`VoiceToneOption`): 维维 / 小荷 / 云舟 / 小天 (`*_jupiter_bigtts`, realtime dialog).
- Realtime bootstrap default: `zh_female_vv_jupiter_bigtts` via `DOUBAO_TTS_SPEAKER` / `DOUBAO_REALTIME_TTS_SPEAKER`.
- **ha2 web** `/api/tts`: pass `voice` from `speakerForUserGender` — **男用户→维维** / **女用户→云舟**（unknown→维维）. Server maps jupiter→HTTP TTS 2.0 uranus (`toHttpTtsSpeaker`; 云舟→`zh_male_m191_uranus_bigtts`). Browser TTS is opt-in only — never default. Remaining delta vs iOS: HTTP unidirectional vs realtime dialog, plus web gender-opposite vs iOS user-picked tone.
- **ha2 mini**（`projects/miniprogram`）：沉浸式陪聊已接同一 `/tts`（`utils/tts.ts` `createReplySpeaker`，首句出声；性别对调同 web）。回应阶段用 RecorderManager PCM 帧能量打断（`utils/bargeIn.ts`），失败时仍可点麦。未配置 Doubao realtime App-Id/Token 时 TTS 静默失败，界面退回纯文字。**「小程序」默认指本包，不是仓库根 `miniprogram/`。**

## AI Tab UI

- Composer 旁的麦克风进入沉浸式连续对话。进入页面不自动开麦。
- 语音一律是陪聊：安静约 0.45 秒就接话并主动提问，回复时可以打断，然后继续听。语音轮的系统提示要求最多两句短口语。
- **ha2 web** 沉浸式全屏：只显示 Aura 动效 + 出声/收音；不展示字幕、对话气泡、状态文案或进度文字（`ImmersiveVoice`）。小程序仍可有字幕气泡（未在本改动对齐）。
- 没有倾听模式，也没有陪聊/倾听切换。建档里的「我说完了 · 生成画像」仍是生成画像。
- Mode chips「完善档案 / 陪伴 / 理想对象*」。**提升计划默认不在**；用户在建档或陪伴里说到自己的缺点或想提升的点，或合拍婉拒理由里有可练习的相处方式，才出现。焦点写在 `profile.plan_offer`（`{visible, source: chat|match_feedback, focus}`）。chip/标题随 `user.gender`（男→理想女友 / 女→理想男友 / 其他→理想对象）。
- 「理想对象」建档表单在 `disableScroll` 页内用 **固定高度 `scroll-view`**（`height:0; flex:1`），可上下滑动看完描述/标签/照片；摘要描述不再 2 行截断。Web 编辑卡 `max-h + overflow-y-auto`。
- 「提升计划」出现后，导读和任务围着触发那句原话（`coachingFromFocus`）；没有原话才退回档案短板模板（`derivePlanIntroFromLocalProfile` / `derivePlanTasksFromLocalProfile`）。「理想对象」`localStorage` key `ha2_ideal_gf_profile`（web+mini 同 helpers：`projects/src/lib/ai-tab.ts`）。
- **ha2 web**（`projects/src/app/ai/page.tsx`）与 **ha2 mini**（`pages/ai`、`pages/onboarding`）语音开麦策略一致（点麦才听）。两端沉浸式均接 `/tts`（`voice` = `speakerForUserGender`：男→维维 / 女→云舟；jupiter→uranus 服务端映射）。web 浏览器 TTS 仅 `allowBrowserFallback`；mini 用 InnerAudioContext，无浏览器兜底。

## 心动 tab（PDF「Matching/Heartbeat」+ 工具箱）

PDF 要点（`合拍AI需求文档` p23 / p26 / p29）：
- PDF 曾写底栏第二项 **合拍 ↔ 心动** 互斥改名；**当前临时 IA**：四 Tab 同时展示 `专属AI | 合拍 | 心动 | 我的`（无 mutual 时心动为空态）。
- 工具箱：① 语音/文字/视频聊天中的 AI 辅助 ② 恋爱全案管家（约会方案）③ 情感资产保险箱（偏好记忆）④ 挽回和急救。
- 产品边界（L1）：真实双边消息；AI **只写草稿**，不自动发送、不冒充对方；LLM **不**打匹配分 / 不改 `pending→mutual→heartbeat→closed`。

### ha2 实现（诚实标注）

- Web：`/crush` 列表（状态条 + 对象卡 + PDF 工具箱）→ `/crush/[id]` 对话（状态条、下一步 chips、工具箱草稿）。
- API：`GET/POST /api/crush`、`/api/crush/conversation`；`source: ha2_local_crush`。
- **不是** FastAPI `/api/v1/heartbeat/*`（演示用户 `ha2-demo-111` 无 Harmonix 数值 user_id）。根包 `frontend` / `miniprogram/pages/chat` 才是正式 heartbeat。
- 演示账号 **`111@111` / `111111`**：登录或 `GET /api/crush?userId=ha2-demo-111` 时幂等种子 mutual 对象「林清」+ 一条对方开场白。也可手动：`cd projects && pnpm exec tsx scripts/seed-demo-crush.ts`。

### 如何看到心动

1. 本地：`cd projects && pnpm dev`（多为 `http://localhost:5001`；生产 basePath `/ha2`）。
2. 打开登录页 → `111@111` / `111111`。
3. 底栏始终为 **专属AI | 合拍 | 心动 | 我的**；点「心动」见林清；点进对话可用工具箱生成草稿后手动发送。
4. 生产：`https://yqchen.blog/ha2`（需先 `pnpm build` + 重启 `harmonix-ha2` 使 seed/API 生效）。

## 合拍 Tab（iOS 对齐 + 付费）

Web `/match` 与 mini `pages/match` 对齐 iOS 三栏交互：**合拍候选 / 已表达 / 收到的心动**。

交互节拍（与 iOS `MatchesView` 同构，ha2 本地数据）：
- 候选卡：小头像 + meta + 匹配% + 意向顺位 + 说明 + chips + 分项条 → **申请看照片（B）** / **确认感兴趣** / **不合适·告诉AI（反馈 sheet）**
- 确认感兴趣 → 卡片移出候选、进入「已表达」；**不自动切 Tab**（与 iOS 一致）
- 「收到的心动」：fixture 入站（周予/韩墨）+ **查看决策** / **婉拒**；空态诚实
- **查看决策**（`/match/candidate/[id]` / mini `match-detail`）：对齐 iOS `DecisionView` — 匹配分 + AI 解释 + 心动资格检查 + 确认感兴趣/进心动；**不是**旧的大图「表达心动」壳
- 概览条：**匹配偏好** sheet + **套餐** A/B/C（增加对象在套餐 sheet 内）

API：`GET /api/match/candidates`（matches + expressed + received）；`GET/POST /api/match/received`；`GET/POST /api/match/feedback`；`GET/PATCH /api/match/preferences`；`GET/POST /api/match/billing`。评分仍为 fixture 常量，非 LLM。

小程序：逻辑同上；**不改 look&feel**（复用既有 card/sheet 样式，仅改文案与接线）。

确认感兴趣：`POST /api/crush` → `status=interested` →「已表达」；**不再**一键 mutual。Demo `111@111` 仍靠 seed 林清 `mutual` 切「心动」Tab。

套餐（全部**演示支付**）：A ¥2000 三年保障（含退款承诺）/ B ¥10 次 / C ¥500 永久会员（无退款）。旧 `POST /api/match/photo-unlock` 仍可用。

Demo：用非 `111@111` 进合拍 → 确认感兴趣看「已表达」；「收到的心动」有 fixture；套餐/看照片走演示支付。`111@111` 因种子 mutual 进心动。

- Custom tab bar / web `BottomNav`: `专属AI | 合拍 | 心动 | 我的`. 合拍在心动进行中隐藏；成功结束或一方退出后恢复。
- 合拍 → `pages/match` / `/match`；心动 → `pages/crush` / `/crush`（无 mutual 时 empty state，不互跳）。
- 双方确认 mutual 后 `switchTab` / `router.push` 到心动。
- 心动对话：`pages/crush-chat` / web `/crush/[id]` 读写 `/crush/conversation`；AI 工具箱经 `/llm/chat` 只写入草稿，不自动发送、不冒充对方。
- **Gap vs Harmonix root**：ha2 crush 用本地 `interested|mutual` + `/api/crush*`，不是 FastAPI `matches.status=heartbeat` / `/heartbeat/*`。根小程序 `miniprogram/pages/chat` 才是正式 heartbeat 客户端。

This package is **separate** from the Harmonix root `miniprogram/` (which talks to FastAPI `/ha/api/v1`).
