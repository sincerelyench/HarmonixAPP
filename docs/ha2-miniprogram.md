# ha2 WeChat Mini Program

Port of the `projects/` (ha2) Next.js app into a WeChat mini program package at `projects/miniprogram/`.

- Open **`projects/`** in 微信开发者工具 (`miniprogramRoot: miniprogram/`)。不要打开仓库根目录。
- Public `project.config.json` uses `touristappid`；真实 AppID 写在 `project.private.config.json`（与根包约定一致）。
- `app.json` 已声明 `plugins.WechatSI`（`wx069ba97219f66d99` @ `0.3.5`）供陪聊/倾听 **interim 流式字幕**。须用已在公众平台授权该插件的真实 AppID（`project.private.config.json`）打开；`touristappid` 未授权时会启动失败，可临时去掉 plugins 调试。
- API default: `https://yqchen.blog/ha2/api` — override with `wx.setStorageSync('ha2_api_base', ...)`.
- Auth uses login/register `token` + Bearer / `X-Ha2-Session` (cookie still used by web).
- See `projects/miniprogram/README.md` for pages, gaps (no Doubao duplex), and demo login `111@111` / `111111`.

## Onboarding / 完善档案

- Welcome explains why we collect info + lists six Harmonix facets: 工作身份、关系愿景、冲突处理、生活价值观、家庭时间线、自我觉察.
- Chat + AI「完善档案」show conversation/archive progress chips; system prompt steers one uncovered facet at a time (mirrors ha2 web `conversation-progress` + archive mode).
- Summary step renders structured cards（自我状态 / 性格标签 / 核心议题 / 成长点 / 理想对象 / 行动计划）— never dump raw JSON.
- 「确认并进入 AI」uses `POST /onboarding/save` (`action: finish`) + `POST /api/profile`. Demo user `111@111` is upserted into `ha2_users` so profile updates no longer 404/500.

## ASR / live caption

- Server `projects/src/app/api/asr` prefers Doubao `result.text` and must **not** also concatenate `utterances[].text` (that caused duplicated transcripts).
- Client `utils/asrText.ts` + `utils/voice.ts` also normalize exact 2× concatenations and ignore double `onStop` within 2s.
- `utils/liveSpeech.ts` + `utils/voice.ts`: prefer WechatSI `onRecognize` interim → overlay「实时识别」区；stop 后 `onStop` final（空则文件 ASR）。插件不可用时 `RecorderManager` → `/api/asr` +「正在聆听…」。
- Applies to AI Tab voice overlay (陪聊/倾听) and onboarding chat mic.
- Redeploy ha2 for the ASR route fix to take effect in production.

## Production ops note

- `harmonix-ha2.service` runs on the **host**, not inside Docker. `DATABASE_URL` / `REDIS_URL` must use `127.0.0.1` (published ports), not compose DNS names `postgres` / `redis`. Override: `/etc/systemd/system/harmonix-ha2.service.d/override.conf`.
- Deploy order: complete `pnpm build` so `.next/BUILD_ID` exists, **then** `systemctl restart harmonix-ha2`. Restarting mid-copy causes chat 5xx and mini program「暂时无法回复」.
- Chat failures do not block「我说完了 · 生成画像」(`POST /llm/summary` has a server FALLBACK).

## TTS timbre

- Canonical Doubao speaker (same as iOS vv): `zh_female_vv_jupiter_bigtts` via `DOUBAO_TTS_SPEAKER` / `DOUBAO_REALTIME_TTS_SPEAKER`.
- ha2 web `/api/tts` uses this default; mini program has not wired TTS playback yet.

## AI Tab UI

- Header「通话」(phone icon) opens a voice overlay with iOS-like mode tabs：**陪聊** / **倾听记录**. Default is 陪聊.
- Composer no longer has a bottom mic or separate「倾听记录」button — voice entry is consolidated into header「通话」. Composer keeps text input + send.
- Inside overlay: 陪聊 uses push-to-talk mic; 倾听自动开麦、隐藏 composer mic，点「我说完了」再反馈（会话不关）。
- Voice UX: global 陪聊|倾听 under the composer; mic beside input; both modes accept text + voice. Progressive captions: WechatSI **3s chunk restart** (because `onRecognize` is broken on 0.3.5+ per WeChat community); stream into chat user bubble + caption. Fallback file ASR — never fake interim text.
- Mode chips「完善档案 / 陪伴 / 提升计划 / 理想对象*」字号大于底部 Tab（约 `28rpx` vs `26rpx`）；自定义导航栏标题约 `36rpx`（原生导航栏不可改字号，故用 `navigationStyle: custom`）。四段 chip 均分且可折行，避免小屏挤爆。
- 「提升计划」确认后本地生成可打卡任务列表并跟进进度（ha2 本地 LLM；不接 Harmonix `/improvement`）。
- 「理想对象」mode key `ideal_girlfriend`：本地档案（描述+性格+可选本地照片）→ 再按用户人设对话；chip/标题/prompt 随 `user.gender`（男→理想女友 / 女→理想男友 / 其他→理想对象）；勿做成固定人设。建档编辑时隐藏对话与 composer，照片区显示缩略图。

## Tab 互斥（合拍 ↔ 心动）

- Custom tab bar shows **3** items: `专属AI | 合拍|心动 | 我的` (not four independent tabs).
- Default middle label is「合拍」→ `pages/match`.
- When user has any crush with `status === 'mutual'`, middle becomes「心动」→ `pages/crush`.
- `match` / `crush` pages redirect to the active surface on `onShow` so both never appear as separate tabs.

This package is **separate** from the Harmonix root `miniprogram/` (which talks to FastAPI `/ha/api/v1`).
