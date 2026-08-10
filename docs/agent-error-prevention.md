# Agent Error Prevention Playbook

Purpose: record recurring mistakes and mandatory prevention steps so future agent runs avoid repeat failures.

## Mandatory pre-read rule

Before any code edit, agent must read in order:

1. `docs/agent-error-prevention.md` (this file)
2. `docs/system-context-l1.md`
3. `docs/system-context-l2.md`

If a task conflicts with these docs, update docs first or document exception in PR/commit notes.

## Current client platforms (mandatory)

- Active clients run in **parallel**: native **iOS** (real device) + **miniprogram**, shared backend.
- Do not assume local backend `127.0.0.1` is reachable from iPhone.
- Do **not** ignore `miniprogram/` by default; scope to the track(s) in the task.
- For iOS network failures, check base URL/domain reachability before changing business logic.

## Known mistakes and prevention

### 1) Mistake: demo fallbacks made behavior look fake

- Symptom: onboarding appeared random or overly generic.
- Root cause: fallback heuristics masked AI failures.
- Prevention:
  - critical onboarding path must use real AI extraction or explicit failure
  - if unavailable, return clear error and retry UX

### 2) Mistake: demo user IDs/messages inconsistent

- Symptom: logs/docs mention wrong quick users (`202/303`) while UI uses others.
- Root cause: stale copy after data changes.
- Prevention:
  - keep one canonical quick-user range in UI/docs/scripts
  - when changing quick users, update `frontend/src/App.tsx`, seed script logs, and docs together

### 3) Mistake: script success assumed without service readiness

- Symptom: demo scripts fail with 5xx due to unavailable dependencies.
- Root cause: missing readiness checks and retries.
- Prevention:
  - verify backend health before scripted flow
  - use bounded retries for transient AI/network errors in demo scripts

### 4) Mistake: docs too long for quick agent context

- Symptom: agents spend tokens rediscovering architecture.
- Root cause: no compressed L1/L2 context docs.
- Prevention:
  - maintain concise L1/L2 docs
  - require read order at task start

### 5) Mistake: Doubao endpoint/model mismatch causes 404/401

- Symptom: onboarding fails with `404 Resource not found` or `401 invalid api key`, UI shows AI unavailable.
- Root cause: Ark endpoint/model mismatch, Speech endpoint mismatch, or wrong Doubao credential scope.
- Prevention:
  - use `DOUBAO_BASE_URL` + `DOUBAO_API_KEY` for chat/embedding only
  - use `DOUBAO_LLM_MODEL` and `DOUBAO_EMBEDDING_MODEL` with `DOUBAO_EMBEDDING_DIM=2048`
  - use `DOUBAO_SPEECH_*` for `/ai/speech-to-text`
  - use `DOUBAO_REALTIME_*` for `/voice/*` `companion` / `onboarding`
  - use `DOUBAO_SAUC_ASR_*` for `/voice/*` `listening_record`
  - keep TTS speaker = iOS default `zh_female_vv_jupiter_bigtts` via `DOUBAO_REALTIME_TTS_SPEAKER` / `DOUBAO_TTS_SPEAKER` (backend bootstrap + ha2 `/api/tts`); do not invent a different Doubao speaker per client

### 5a) Mistake: web onboarding mic "does nothing" after record

- Symptom: https://yqchen.blog/ha/onboarding mic click → record UI → stop → spinner → silence (no text, no toast).
- Root cause: Chrome `MediaRecorder` produces webm/opus; backend maps webm → Doubao `ogg_opus`; Doubao returns 503 `audio convert failed`; frontend swallowed 401/503 in catch.
- Prevention:
  - web clients must upload real `wav`/`mp3`/`m4a` (prefer AudioContext PCM→WAV), not browser webm labeled as `ogg_opus`
  - never silent-fail ASR: toast on 401/503/empty transcript; optional Web Speech API fallback

### 5a2) Mistake: ASR transcript duplicated in input/messages

- Symptom: voice result shows the same sentence twice (e.g.「你好世界你好世界」).
- Root cause: Doubao returns both complete `result.text` and nested `utterances[].text`; naive walk+concat joined both.
- Prevention:
  - prefer `result.text` / top-level `text`; only join utterances when full text is absent
  - also collapse exact 2× concatenations; mini program `normalizeAsrTranscript` as client safety net
  - do not fire the same final transcript twice from overlapping `onStop` handlers

### 5b) Mistake: onboarding trait extraction times out behind 60s proxy

- Symptom: iOS shows "服务暂时不可用" / "特质提炼未完成" at 6/6; backend log still has `user_modeling.onboarding_llm_success` a few seconds later.
- Root cause: nginx global `proxy_read_timeout 60` cuts `POST /user/onboard` while Doubao structured extraction takes ~45–70s; wasting time on Responses API empty-text before chat.completions fallback makes it worse. iOS also raised both RootView alert and the bottom failure card.
- Prevention:
  - `llm_service.structured_output` must prefer chat.completions for JSON (Responses is fallback only)
  - keep `/ha/api/` nginx `proxy_read_timeout` ≥ 120s
  - iOS extract request timeout ≥ 120s; on failure, recover via `GET /user/me` if traits already written
  - surface extraction errors only in the inline failure card (no duplicate alert)

### 5c) Mistake: AI listening mode 「我说完了」 dismissed the voice session

- Symptom: user taps 「我说完了」 expecting AI to continue guiding; voice page closes or hangs waiting for a mic press.
- Root cause: button called `closeAndDismiss`; composer mic was a no-op affordance in continuous-capture modes.
- Prevention:
  - 「我说完了」 must keep the session open for AI-led turns (onboarding realtime: Doubao `EndASR`; listening_record: accumulate → `/voice/text-turn` reflection)
  - In full-screen `VoiceChatView` continuous modes (`onboarding` / realtime `listening_record`), hide the secondary composer mic; exit only via close control
  - iOS AI Tab / ha2 mini: keep composer mic (输入+麦+发送) + global 陪聊|倾听; no header「通话」overlay; recognition text goes into the chat user bubble
  - Web / mini program / iOS AI Tab inline voice do not use Doubao realtime WS; use ASR + chat or `/voice/session/open` + `/voice/text-turn`, and still keep the session open after 「我说完了」
  - `listening_record` text-turn must stream summarize + deepened-understanding + feedback (not empty / no-reply)

### 5d) Mistake: mini program SSE Chinese mojibake (`æå½¢…`)

- Symptom: onboarding/companion streamed AI replies show Latin-1 garbled Chinese; local opening + user text look fine.
- Root cause: `wx.request` `onChunkReceived` yields ArrayBuffer; fallback `String.fromCharCode(byte)` treats UTF-8 as Latin-1. WeChat often lacks `TextDecoder`, and even when present, per-chunk decode without `{stream:true}` breaks multi-byte chars at chunk boundaries.
- Prevention:
  - always UTF-8 decode streamed chunks (`TextDecoder` with `stream:true`, or manual UTF-8 with pending bytes)
  - never raw `fromCharCode` on UTF-8 bytes; use `responseType: 'arraybuffer'` with chunked SSE
  - ha2 chat route already sends `Content-Type: text/event-stream; charset=utf-8` — client decode is the usual fix

### 5e) Mistake: ha2 demo save →「更新用户信息失败」

- Symptom: miniprogram onboarding「确认并进入 AI」toasts profile update failure; summary showed raw JSON.
- Root causes (stacked):
  1. Host systemd ha2 used `DATABASE_URL=...@postgres:5432` (Docker DNS). Host cannot resolve `postgres` → `EAI_AGAIN` → 500「更新用户信息失败」.
  2. Demo `111@111` was in-memory only (`ha2-demo-111`); even with reachable DB, UPDATE 0 rows until upserted.
  3. Client dumped `JSON.stringify(summary)` instead of cards; confirm used PUT `/profile` without finish-save alignment.
- Prevention:
  - ha2 host override: `DATABASE_URL`/`REDIS_URL` → `127.0.0.1` published ports (`harmonix-ha2.service.d/override.conf`)
  - `ensureHa2UserPersisted` on login (soft-fail) + profile/onboarding save; session resolve prefers DB demo profile
  - summary UI: self/ideal/plan cards; confirm: `onboarding/save` finish + `POST /profile`

### 5f) Mistake: ha2 onboarding chat shows「暂时无法回复」during deploy

- Symptom: ha2 mini program onboarding（「开始了解你」）replies with「暂时无法回复，请稍后再试。」while progress is already 6/6; opening message still looks fine.
- Root cause: `harmonix-ha2.service` restarted while `.next` was mid-replace (`BUILD_ID` / `middleware-manifest.json` ENOENT), or briefly without host `DATABASE_URL=127.0.0.1` → `/ha2/api/llm/chat` 5xx. Opening text is local (`archiveOpeningMessage`), so only later turns fail. Client catch hid the real status.
- Prevention:
  - finish `pnpm build` (`.next` complete) **before** `systemctl restart harmonix-ha2`
  - keep `harmonix-ha2.service.d/override.conf` with `DATABASE_URL`/`REDIS_URL` on `127.0.0.1`
  - mini program should surface `err.message` (status / SSE error), not only a generic bubble
  - 「我说完了 · 生成画像」uses `/llm/summary` (has FALLBACK) and does **not** require chat replies to succeed

### 6) Mistake: editing onboarding flow without updating the full P0 demo quad

- Symptom: Welcome/Onboarding/OnboardingReview pages diverge from seed script, demo guide, and App.tsx quick users.
- Root cause: P0 introduced four tightly coupled pieces — `Welcome`, `ConsentModal`, `Onboarding` (counsellor-paced), `OnboardingReview` — but agents edited one in isolation.
- Prevention:
  - treat `Welcome` → `ConsentModal` → `Onboarding` → `OnboardingReview` as one atomic unit
  - any change to this flow must be reflected in `seed_demo.py`, `demo_three_users_flow.py`, `onboarding-demo.md`, and `App.tsx` quick users at the same time

### 7) Mistake: adding fixed-step logic back to counsellor-paced onboarding

- Symptom: onboarding reverts to a rigid 5-question script instead of open dialogue with nudge chips.
- Root cause: old pattern was 5 hard-coded steps; P0 replaced it with open-ended flow.
- Prevention:
  - `Onboarding` must never enforce a fixed question sequence
  - extract button must only appear after ≥ 2 user messages, not after a fixed step count
  - nudge chips are suggestions only (max 2 per turn); user is never forced to use them

### 7b) Mistake: virtual ideal girlfriend as fixed persona / fake match data

- Symptom: AI Tab「理想女友」像固定人设陪聊，或把上传/建档失败当成成功；女用户仍看到「理想女友」文案/人设。
- Root cause: skipped user-authored profile (描述+性格+可选照片) and reused matching `ideal_partner_profile` tags or companion history; UI/prompt ignored `users.gender`.
- Prevention:
  - mode key is `ideal_girlfriend`; store in `user_ideal_girlfriend_profiles` + chat `ai_sessions.mode=ideal_girlfriend`
  - require description + (tags or personality_text) before chat; photo optional via `/ideal-girlfriend/photo`
  - chip/page/system prompt follow gender: male→理想女友, female→理想男友, unknown/other→理想对象 (accept male/female/男/女)
  - never score/rank/transition matches; surface upload/AI errors explicitly

### 7c) Mistake: improvement confirm stops at copy without tasks

- Symptom: user confirms 提升计划 but only sees a confirmation sentence; no checklist or progress.
- Root cause: confirm generated growth_plan only; clients did not render or update tasks.
- Prevention:
  - `confirm_plan` must return `tasks[]` + `progress`; clients show checklist
  - complete/feedback via deterministic `PATCH /improvement/tasks/{id}` (LLM must not set done)
  - AI failures on confirm → explicit 503, no fake progress

### 8) Mistake: P1 sub-tab "收到的心动" backed by wrong endpoint

- Symptom: received-interests list is empty or returns the wrong user's data.
- Root cause: reusing the main match list endpoint instead of the dedicated received-interests endpoint.
- Prevention:
  - "收到的心动" must call `GET /api/v1/match/{user_id}/received-interests` exclusively
  - main match list (`GET /api/v1/match/{user_id}`) is for "合拍候选" only
  - never merge these two data sources into a single query

### 8a) Mistake: match upsert wiped seeded/LLM reasons and stalled 合拍列表

- Symptom: after `seed_demo.py`, `GET /match/` hangs 30–90s+ even though DB rows exist; logs show repeated `llm.generate` / Responses empty-text fallbacks.
- Root cause: `_upsert_match` rewrote `ai_reason_text` to the English `"Overall compatibility…"` stub on every list refresh, so `_generate_ai_reason` re-ran for each candidate.
- Prevention:
  - upsert may refresh score/breakdown, but must not replace non-deterministic (seed/LLM) reasons
  - seed reasons must not start with `"Overall compatibility"` (use Chinese demo copy)
  - demo login openids are `"101"`…`"115"` (not `demo_101`) so quick-switch hits seeded personas

### 9) Mistake: Decision page mutual banner missing after both sides confirm

- Symptom: Decision page shows no banner even when match `status = mutual`.
- Root cause: frontend Decision component checked eligibility rules instead of match status directly.
- Prevention:
  - mutual banner must trigger on `match.status === 'mutual'`, not on eligibility conditions
  - heartbeat button copy changes to "确认心动，开始专属旅程" when status is `mutual`
  - these are purely frontend display rules; no backend change required

### 10) Mistake: mini program template expressions used unsupported filters

- Symptom: page renders fail or display raw expression (e.g., `| toFixed(0)` in WXML).
- Root cause: WXML does not support Vue-style pipe filters.
- Prevention:
  - format display values in page/component TS first (e.g., `scoreText`), bind preformatted text in WXML.

### 10a) Mistake: invalid mini program `appid` placeholder blocks DevTools startup

- Symptom: 微信开发者工具无法打开/编译 `miniprogram/`（appid 无效或项目启动失败）。
- Root cause: `project.config.json` used non-AppID string `__LOCAL_WECHAT_APPID__`.
- Prevention:
  - public `project.config.json` must use `touristappid` (or a real AppID)
  - put developer/team AppID in `project.private.config.json` (overrides public)
  - open the `miniprogram/` directory, not the repo root; for ha2 open `projects/` (`miniprogramRoot: miniprogram/`)
  - keep TypeScript plugin green: no missing required fields / wrong `logger` arity that fail compile
  - live caption may use WechatSI when authorized; without auth, code must fall back to RecorderManager + file ASR with honest「正在聆听…」, never fake interim text

### 10b) Mistake: declaring WechatSI in `app.json` without MP plugin authorization

- Symptom: 微信开发者工具「启动失败」/「插件未授权」；ha2 / root 小程序无法编译预览。常出现在刚为实时字幕把 `plugins.WechatSI` 写进 `app.json` 之后。
- Root cause: `app.json` → `plugins` 是启动硬依赖。AppID（含 `touristappid`）未在公众平台添加同声传译插件（`wx069ba97219f66d99`）时，整包拒绝启动；运行期 `requirePlugin` 兜底来不及执行。
- Prevention:
  - **未授权前不要**声明 `plugins.WechatSI`；授权后必须写入才能 `requirePlugin` 做 interim 流式字幕
  - ha2（`projects/miniprogram/app.json`）在 AppID 已添加「微信同声传译」后应保留 `plugins.WechatSI`（`0.3.5` / `wx069ba97219f66d99`）；用 `project.private.config.json` 的真实 AppID 打开，不要用裸 `touristappid` 测插件
  - 语音路径：`requirePlugin('WechatSI')` + `getRecordRecognitionManager`（provider `wx069ba97219f66d99`）。**勿只靠 `onRecognize`**：0.3.5+ 社区反馈已失效；用短 chunk（~3s）`onStop` 累加并自动 restart 做渐进上屏，并写入对话气泡
  - 插件不可用时 `voice.ts` 回退 RecorderManager +「正在聆听…」（不造假字）；看控制台 `[liveSpeech] probe` / `[voice] fallback`
  - **不要**在创建 VoiceRecorder 时立刻 `getRecorderManager()`：与 WechatSI 共用录音单例会抢 `onStop`，导致实时识别无字幕；仅 fallback 时再懒创建
  - 通话 overlay 字幕区须放在底部 `overlay-ft` 内（`flex-shrink:0`），勿夹在 `flex:1` 消息区与 footer 之间否则会被挤出屏
  - 开麦后立刻 `setData(recording/liveCaption)`，勿只等插件 `onStart`
  - 插件版本号须与公众平台已启用版本一致；升级后台版本时同步改 `app.json`
  - 参考副本：`app.plugins.wechatSI.example.json`

### 11) Mistake: custom tab bar switched to page not present in `tabBar.list`

- Symptom: `wx.switchTab` fails silently or cannot navigate to the intended tab page.
- Root cause: dynamic custom tab bar included a page (e.g., `pages/chat/chat`) missing from `app.json` `tabBar.list`.
- Prevention:
  - all pages used by `wx.switchTab` must be declared in `app.json` `tabBar.list`, even if hidden by custom rendering logic.
  - Product UI shows only 3 tabs (`专属AI | 合拍↔心动 | 我的`); keep both match+chat/crush pages in `tabBar.list` but render one middle entry via custom tab bar.

### 11a) Mistake: edited root `miniprogram/` while user was on ha2 `projects/miniprogram/`

- Symptom: screenshot still shows「录/麦/发/通话」text buttons after icon CSS landed in `miniprogram/pages/discover`.
- Root cause: dark AI 陪伴 UI +「文字 + 语音随时聊」is **ha2** (`projects/miniprogram/pages/ai/`), not root Harmonix discover (light theme).
- Prevention:
  - Match screenshot copy/theme to package before editing: dark peach → `projects/miniprogram`; light coral → root `miniprogram/`.
  - Dual-track: if task says「小程序」and screenshot is ambiguous, confirm which package or fix both.
  - ha2 AI Tab: global 陪聊|倾听 under composer; mic beside input; no header「通话」overlay. Live caption via WechatSI or honest「正在聆听…」— never fake interim.

### 12) Mistake: editing Intro flow without treating it as an atomic unit

- Symptom: Intro steps, ConsentModal, IntroGate, and `INTRO_STORAGE_KEY` fall out of sync — e.g. gate checks a different key than what Intro writes, or modal fires at the wrong step.
- Root cause: P3 replaced `Welcome` with a 4-step `Intro`. The unit now has four tightly coupled pieces.
- Prevention:
  - Treat `Intro.tsx` (4 steps + profile form) → `ConsentModal` (Step 4 CTA) → `localStorage["harmonix_intro_seen"]` write → `IntroGate` check as one atomic unit. Any change to one must be reflected in all.
  - `INTRO_STORAGE_KEY` is exported from `Intro.tsx` and imported by `App.tsx`. Never hardcode the string in two places.
  - If the storage key changes, update `Intro.tsx`, `App.tsx`, and the mini program port together.
  - When `onboarding_stage` backend sync is implemented (open TODO), add it here as a fifth piece of the unit.

### 13) Mistake: breaking companion / onboarding service isolation

- Symptom: companion chat session leaks into onboarding state, or vice versa — e.g. onboarding topics appear in companion history, or companion session count interferes with onboarding Redis TTL.
- Root cause: both services use Redis and SSE; they look similar and it is tempting to share helpers.
- Prevention:
  - Companion service (`companion_service.py`) and onboarding chat service (`onboard_chat_service.py`) must keep separate Redis key prefixes, chat histories, and session management logic.
  - Companion Redis keys: `companion_session:{session_id}` and `companion_index:{user_id}`.
  - Onboarding Redis key: `onboard_session:{user_id}`.
  - Never merge chat histories across these key namespaces.
  - Allowed shared signal: user-level `covered_topics` via `get_state` / `record_topics_from_turn` so companion (and listening_record) can steer/advance archive facets while onboarding is incomplete — this is not sharing session history.
  - Companion sessions are keyed by UUID `session_id` (one user → many sessions). Onboarding is keyed by `user_id` (one active session per user). Do not conflate these models.
  - SSE event protocol (`delta`/`meta`/`done`/`error`) is shared by convention only; the payload schemas differ. Do not assume companion and onboarding `meta` fields are identical.

### 14) Mistake: Custom TabBar in WeChat Mini Program obscures bottom content

- Symptom: The bottom area of scrollable pages or fixed bottom elements (like chat input bars) are hidden behind the custom TabBar and cannot be scrolled into view or interacted with.
- Root cause: WeChat Mini Program custom TabBars use `position: fixed` or `absolute` and overlay the page content. Standard `env(safe-area-inset-bottom)` only accounts for the OS home indicator, not the TabBar height itself.
- Prevention:
  - For any page that is part of the TabBar (`app.json` -> `tabBar.list`), ensure the main scrollable area or fixed bottom elements have enough padding/margin to clear the TabBar.
  - Add `calc({TabBarHeight}rpx + env(safe-area-inset-bottom))` to the `padding-bottom` of the scroll-view or the `bottom`/`margin-bottom` of fixed elements. For example, if the TabBar is 100rpx tall, use `calc(116rpx + env(safe-area-inset-bottom))` or `120rpx` for a safe margin.
  - Test this explicitly on pages like Chat, Discover, and Profile.

### 15) Mistake: iOS device uses localhost API base

- Symptom: UI popup shows "Could not connect to the server." or 网络连接失败.
- Root cause: dev base URL set to `http://127.0.0.1:8000`, which points to the iPhone itself, not the Mac backend.
- Prevention:
  - treat iOS real device as primary debugging client
  - in develop mode on real devices, default API base to a reachable HTTPS domain
  - keep localhost base only for DevTools simulator/local machine workflows

### 15b) Mistake: iOS voice「连接异常」from broken Doubao handshake

- Symptom: AI 倾听 /「通话」shows `中断` + `连接异常` + `连接异常，请重试`;「重新连接」repeats the same failure;「建档进度」may still render (onboarding voice entry).
- Root cause (stacked):
  1. `StartConnection` was encoded with a sequence field (`flags=0x05`) while Doubao's official example is event-only (`flags=0x04`, bytes `[17 20 16 0 0 0 0 1 0 0 0 2 123 125]`).
  2. `StartSession` was sent immediately without waiting for WebSocket `didOpen` / `ConnectionStarted` (event 50).
  3. `connectionFailed` / `sessionFailed` were only logged, so failures collapsed to generic `humanReadableError` →「连接异常，请重试」.
  4.「重新连接」re-entered `startCompanionRuntime` without tearing down the half-open socket / clearing `sessionID`.
- Prevention:
  - encode StartConnection/StartSession as event-only frames (`sequence: 0`); keep connect id in `X-Api-Connect-Id` header
  - handshake order: WS open → StartConnection → wait event 50 → StartSession (prefer backend `start_engine_payload`) → wait event 150
  - surface `PROVIDER_CONNECTION_FAILED` / `PROVIDER_SESSION_FAILED` / timeout codes in UI
  -「重新连接」must `teardownRealtimeRuntime`, clear `sessionID`, then open+bootstrap again

### 16) Mistake: adding another independent AI chat ledger

- Symptom: a new AI feature appears to work locally but history continuity breaks across onboarding, companion, and voice surfaces.
- Root cause: implementing feature-specific chat storage instead of writing to the canonical unified AI conversation model.
- Prevention:
  - accepted target architecture is `ai_sessions` + `ai_turns` as the canonical AI conversation ledger
  - do not add a new long-term AI chat store in Redis, Postgres, or client state without a new ADR
  - during migration, treat current onboarding/companion/voice ledgers as transitional only
  - if a feature needs realtime behavior, separate transport/control-plane concerns from canonical history storage

### 17) Mistake: treating voice UI as a second chat history page

- Symptom: voice screen shows subtitles, message history, summary, and status blocks all at once, while the main chat surface also exists elsewhere.
- Root cause: mixing live voice interaction responsibilities with canonical history responsibilities in one page.
- Prevention:
  - unified history should appear in the primary chat page only
- `VoiceChatView` should be a live voice/subtitle surface, not a second transcript/history product
- committed final turns may be stored canonically, but live partials should remain presentation-only

### 17a) Mistake: voice insight strip always visible with `+0` rows

- Symptom: companion / listening / onboarding voice always shows「我对你的了解正在增加」plus「对你的了解 +0」「理想对象画像 +0」etc.
- Root cause: permanent facet checklist rendered by default; `+\(captured)` displays zero when no topics are covered; discovery poll also set `skipNextCoverageTip` on every refresh and could swallow real increases.
- Prevention:
  - do **not** render a permanent insight/facet strip during voice or AI chat
  - show a transient tip only when `covered_topics` gains a new archive facet (never tip on empty / no-op / bootstrap seed)
  - auto-dismiss tip in ~2.6s; never show `+0` rows
  - bootstrap/open may suppress tip once; discovery polls must not suppress real deltas
  - apply to companion + listening + archive/onboarding voice and text surfaces (iOS / ha / ha2 / miniprogram)

### 18) Mistake: iOS stale token never recovers after backend token invalidation

- Symptom: app repeatedly shows "登录状态失效，请重新登录" / onboarding bubble "请求失败 (401)" on chat/voice.
- Root cause: bootstrap only checked whether token exists, not whether token is still valid; SSE/`stream` mapped non-2xx to generic errors and never re-logged in; missing token silently omitted `Authorization`.
- Prevention:
  - during bootstrap profile sync, treat `401` as recoverable and auto re-login once
  - clear stale keychain token before re-login, then retry profile fetch
  - runtime authenticated calls (`onboard-chat`, ASR, voice bootstrap) must use `AppStore.withAuthRetry` / recover-once on `APIError.unauthorized`
  - `APIClient.stream` must throw `.unauthorized` on HTTP 401 (not `.invalidResponse`)
  - `requiresAuth` requests with empty token must throw `.unauthorized` instead of sending bare
  - keep non-auth network failures as soft-fail so local flow state still works offline

### 19) Mistake: SwiftUI TextField.onSubmit steals Return from Chinese IME

- Symptom: Simulator/device chat cannot finish Chinese Pinyin composition; Return sends incomplete latin text or aborts IME.
- Root cause: `TextField` + `.submitLabel(.send)` + `.onSubmit` treats IME-confirm Return as send.
- Prevention:
  - chat composers use `IMESafeChatTextField` (UIKit) and only send on Return when `markedTextRange == nil`
  - keep an explicit send button as the primary path
  - do not reintroduce bare `.onSubmit` on chat `TextField`s
- Simulator Chinese input also needs: Settings → General → Keyboard → add Chinese; I/O → Keyboard → uncheck **Connect Hardware Keyboard** for soft-keyboard Pinyin

- For onboarding/matching/decision changes:
  - check deterministic boundary is preserved
  - check API error semantics are intentional
  - update docs in `docs/` if behavior changed
- For demo changes:
  - update scripts + UI quick users + demo guide as one unit

## Fast verification list

- run `make verify` (backend `@pytest.mark.smoke`) before claiming verification — see `docs/verification.md`
- backend starts and responds
- onboarding endpoint returns expected status (success or explicit AI unavailable)
- matches endpoint returns ranked candidates
- confirm + heartbeat transitions still work
- docs references are not stale
