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
  - seeded quick users were removed (HX-19); do not reintroduce 101~105
  - purge leftovers via `docs/purge-demo-users.md` / `seed_demo.py`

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
  - 2026-12 迁移：`doubao-seed-2-0-pro-260215` 在方舟已标记 `Retiring`；后端默认 `DOUBAO_LLM_MODEL` 升级为 `doubao-seed-2-1-pro-260915`。2.1-pro 默认开思考时实测会把内部规划文本漏进回复正文（陪伴场景），且延迟 5–11s；豆包补全/流式/结构化路径已统一经 `_completion_options` 显式关思考（`thinking: {"type": "disabled"}`），新增豆包直调不得绕过该入口。只换模型 ID 不加关思考参数是不安全升级。
  - 2026-12 迁移：`doubao-embedding-vision-250615` 在方舟已标记 `Retiring`；默认 `DOUBAO_EMBEDDING_MODEL` 升级为 `doubao-embedding-vision-251215`（同 `/embeddings/multimodal` API，实测原生 2048 维）。embedding 缓存键必须经 `profile_embedding_cache_key(user_id, model)` 构造（含模型名），禁止手写 `embedding:{user_id}`——否则换模型后 TTL 内旧向量会以新 `model_name` 写库，造成向量空间静默污染。换模型后必须跑 `rebuild_embeddings.py` 全量重算。
  - ha2 `/api/llm/chat|summary|insight` must call `getDoubaoChatModel()` (`DOUBAO_LLM_MODEL`). Do not hardcode `doubao-seed-2-0-lite-260215` / `mini` — those endpoints return `InvalidEndpoint.ClosedEndpoint` while `doubao-seed-2-0-pro-260215` still answers. Opening text is local, so only later turns look like “AI 不回复”.
  - use `DOUBAO_SPEECH_*` for `/ai/speech-to-text`
  - use `DOUBAO_REALTIME_*` for `/voice/*` `companion` / `onboarding`
  - use `DOUBAO_SAUC_ASR_*` for `/voice/*` `listening_record`
  - keep realtime bootstrap TTS default = iOS `zh_female_vv_jupiter_bigtts` via `DOUBAO_REALTIME_TTS_SPEAKER` / `DOUBAO_TTS_SPEAKER` (backend `/voice/session/bootstrap`)
  - realtime TTS `audio_config.format` must be `pcm_s16le` @ 24000 (not bare `pcm` / OGG Opus) — see mistake 5a4
  - ha2 web `/api/tts` must pass `voice` from `speakerForUserGender(user.gender)` (gender-opposite iOS VoiceToneOption ids: male→维维 `zh_female_vv_jupiter_bigtts`, female→云舟 `zh_male_yunzhou_jupiter_bigtts`); route maps jupiter→HTTP `*_uranus_bigtts` via `toHttpTtsSpeaker` for `seed-tts-2.0` (云舟→`zh_male_m191_uranus_bigtts`, 小天→`zh_male_taocheng_uranus_bigtts`). Never pass jupiter ids raw to unidirectional TTS — causes `55000000 resource ID is mismatched` then wrong browser timbre
  - `playHa2Tts` must **not** default to browser `speechSynthesis` (opt-in `allowBrowserFallback` only); system voices ≠ Doubao
  - do not invent non-iOS Doubao speaker ids for client selection; keep the four `VoiceToneOption` ids as the only allowed client set (HTTP mapping is server-side)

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

### 5a3) Mistake: web TTS timbre ≠ iOS (browser voice / wrong speaker resource)

- Symptom: ha2 web AI/onboarding TTS sounds like system Chinese (Tingting etc.) or otherwise not 维维/云舟.
- Root cause: clients passed iOS realtime `*_jupiter_bigtts` into HTTP `/api/v3/tts/unidirectional` + `seed-tts-2.0` → Doubao `55000000 resource ID is mismatched`; `playHa2Tts` then silently fell back to `speechSynthesis`.
- Prevention:
  - keep client `voice` as VoiceToneOption jupiter ids; map with `toHttpTtsSpeaker` in `/api/tts` (维维/小荷 keep `*_uranus_bigtts` name; 云舟→`zh_male_m191_uranus_bigtts`; 小天→`zh_male_taocheng_uranus_bigtts`)
  - default `allowBrowserFallback: false` in `playHa2Tts`
  - accept residual delta: realtime dialog jupiter vs HTTP uranus; web gender-opposite vs iOS picker default 维维

### 5a5) Mistake: chat waits for the whole reply, then a whole mp3

- Symptom: companion / onboard bubbles stay empty for most of a minute, then the full sentence appears at once; ha2 voice stays silent until the reply is finished and `/api/tts` returns a complete mp3.
- Root cause (measured on `http://8.216.53.29`):
  1. Seed models think before `delta.content`. The 30s stream timeout cancels that stream, then companion/onboard/ideal/improvement call `llm_service.generate` (Responses API first) and only then fake-chunk the finished text at 8 characters.
  2. ha2 web called `playHa2Tts` only after the SSE loop.
- Prevention:
  - chat completions pass `extra_body.thinking = {type: disabled}` via `llm_service._completion_options` so visible tokens stream. Ideal-girlfriend and improvement coach streams must use `stream_messages` / `complete_messages`, not a raw SDK call that skips that entry.
  - if any token was already yielded, do not regenerate the reply; a zero-token failure uses `complete_messages` (no Responses detour)
  - ha2 web speaks the first clause while the rest is still streaming (`createReplySpeaker`); do not wait for the whole reply and one TTS file
  - SSE clients keep a trailing partial line; a chunk split mid-line must not be dropped (`readSseJson`)

### 5a6) Mistake: `raise_http_error` called with positional arguments

- Symptom: demo purchase without confirm returns HTTP 500 instead of the 400 the UI expects.
- Root cause: `raise_http_error` is keyword-only. `raise_http_error(400, "CONFIRM_REQUIRED", "...")` raises `TypeError` before the HTTP error is built.
- Prevention: always pass `status_code=`, `code=`, and `message=`.

### 5a4) Mistake: iOS realtime TTS plays as noise/static

- Symptom: Doubao realtime assistant speech is white noise / static instead of clear Chinese speech; ASR / listening_record may still work.
- Root cause (stacked):
  1. StartSession used `tts.audio_config.format = "pcm"`. On Doubao realtime dialog, `"pcm"` is float32 PCM (and unset defaults to OGG Opus). iOS `RealtimeAudioPlayer` treats payload as Int16 LE → static.
  2. After voice processing, `playerNode.outputFormat` becomes Float32@hw rate; scheduling Int16 into that format via `int16ChannelData` is a no-op / garbage.
- Prevention:
  - bootstrap + iOS StartSession must force `format: "pcm_s16le"`, `sample_rate: 24000`, `channel: 1` (overwrite, do not keep bootstrap `"pcm"`)
  - player converts Int16@24k → Float32@mixer rate with `AVAudioConverter` before `scheduleBuffer`
  - decompress gzip realtime payloads (same as SAUC) before treating as PCM
  - speaker resource mismatch (`55000000`) is a separate web HTTP-TTS issue; realtime still uses `*_jupiter_bigtts` with `volc.speech.dialog`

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
  - ha2 web / ha2 mini / 根小程序专属 AI：点麦克风进入沉浸式连续对话（`ImmersiveVoice` / 全屏层），不要退回一次性 `VoiceInput`。语音一律是陪聊：安静约 0.4 秒就接话并提问，说话可打断。ha2 web 用 `createReplySpeaker` 分句出声，不要等整段回复和整段 TTS。语音轮最多两句短口语。打断要停掉正在播的句子，并取消还没结束的对话请求。不要再提供「倾听」，界面也不要出现陪聊/倾听切换，也不要靠「我说完了」才接话。进入页面不自动开麦。不用 Doubao realtime WS。**文字发送只回文字气泡，禁止在非 immersive/`spoken` 路径自动 `playHa2Tts`**（曾有 bug：`ai/page.tsx` / `ChatStep` 在 `else` 分支对文字回复整段播 TTS）。
  - iOS AI Tab 仍是 composer 麦，没有陪聊/倾听切换，也没有这个全屏层。说完一轮会立刻回复。
  - **Onboarding 对话麦克风**（ha2 web `ChatStep`、ha2 / 根小程序 onboarding、iOS Onboarding 输入栏麦克风）点按进入**沉浸式连续对话**：听完一句就回复，回复结束后继续听，助手说话时开口可以打断。不要做成「录一句塞进文字输入框」。ha2 web 用 PCM WAV ASR + `/llm/chat` + TTS（不是豆包 realtime WS）。iOS 输入栏麦克风打开 `VoiceChatView` realtime。小程序留在全屏语音页，沿用现有 ASR，每轮回复后自动再听（无豆包 realtime WS）。文字输入仍是单独入口。ha2 web 与小程序进入对话页不要自动打开这场连续会话（仍要点麦克风）。iOS Onboarding 会话就绪后仍可进入 `VoiceChatView`；输入栏麦克风走同一页，不要改回文字录音。进度只留进度条和计数（ha2 为 n/24）。进度条下面不要列出具体要问的切面名称，也不要写介绍档案材料的文字（例如三支柱）。不要改 24 条计数规则。
  - Web / mini program inline voice do not use Doubao realtime WS; use ASR + chat or `/voice/session/open` + `/voice/text-turn`, and still keep the session open after 「我说完了」
  - iOS AI Tab inline mic: prefer SAUC streaming ASR (live partials in chat bubble; bootstrap via `listening_record`); do not attach Doubao realtime duplex WS to the composer. On SAUC failure, fall back to file ASR with honest「正在聆听…」
  - `listening_record` text-turn must stream summarize + deepened-understanding + feedback (not empty / no-reply)

### 5d) Mistake: mini program SSE Chinese mojibake (`æå½¢…`)

- Symptom: onboarding/companion streamed AI replies show Latin-1 garbled Chinese; local opening + user text look fine.
- Root cause: `wx.request` `onChunkReceived` yields ArrayBuffer; fallback `String.fromCharCode(byte)` treats UTF-8 as Latin-1. WeChat often lacks `TextDecoder`, and even when present, per-chunk decode without `{stream:true}` breaks multi-byte chars at chunk boundaries.
- Prevention:
  - always UTF-8 decode streamed chunks (`TextDecoder` with `stream:true`, or manual UTF-8 with pending bytes)
  - never raw `fromCharCode` on UTF-8 bytes; use `responseType: 'arraybuffer'` with chunked SSE
  - ha2 chat route already sends `Content-Type: text/event-stream; charset=utf-8` — client decode is the usual fix

### 5d2) Mistake: ha2 local `pnpm dev` looks dead on macOS

- Symptom: `pnpm dev` fails/hangs, or opening `http://localhost:5000` returns 403 / wrong app; second start hits `.next/dev/lock`; pages 200 but `/api/*` 404/500 with Turbopack panics (`static_sorted_file` range / incompatible version).
- Root cause: macOS Control Center (AirPlay Receiver) binds `:5000` and cannot be killed; `scripts/dev.sh` used Linux-only `ss` so it never cleared ports; stale Next lock blocks restart. Turbopack FS cache under iCloud-synced `projects/.next` corrupts easily. Separately, root `.env` pointing `DATABASE_URL`/`REDIS_URL` at unreachable remote hosts (`yachen.blog` / closed Redis) makes `/api/profile` 500 even when pages compile.
- Prevention:
  - use `pnpm dev` which falls back to `:5001` when `:5000` is a system listener; clear `.next/dev/lock` on start
  - custom server defaults to webpack in dev (`HA2_USE_TURBOPACK=1` to opt into turbopack); wipe `projects/.next` if cache already corrupt
  - local ha2 DB/Redis must be `127.0.0.1` published docker ports (`projects/.env` overrides)
  - local AI URL is `http://localhost:5001/ai` (or `:5000/ai` when free); `/ha2` basePath is production-only

### 5e) Mistake: ha2 demo save →「更新用户信息失败」

- Symptom: miniprogram onboarding「确认并进入 AI」toasts profile update failure; summary showed raw JSON.
- Root causes (stacked):
  1. Host systemd ha2 used `DATABASE_URL=...@postgres:5432` (Docker DNS). Host cannot resolve `postgres` → `EAI_AGAIN` → 500「更新用户信息失败」.
  2. (Historical) Demo `111@111` was in-memory only (`ha2-demo-111`); HX-19 removed that demo account entirely.
  3. Client dumped `JSON.stringify(summary)` instead of cards; confirm used PUT `/profile` without finish-save alignment.
- Prevention:
  - ha2 host override: `DATABASE_URL`/`REDIS_URL` → `127.0.0.1` published ports (`harmonix-ha2.service.d/override.conf`)
  - `ensureHa2UserPersisted` on login (soft-fail) + profile/onboarding save; session resolve prefers DB demo profile
  - summary UI: self/ideal/plan cards; confirm: `onboarding/save` finish + `POST /profile`
  - chat transcript must be written on the same `ha2_onboarding_sessions` row (keep the returned `id`). Do not POST `finish` with `messages: []`
  - do not `reset()` local onboarding state just because the in-memory auth user still has an empty `profile` — that races the save. A non-empty `ha2_users.profile` on the next visit goes to `/ai` (explicit redo uses `/?redo=1`)
  - ha2「我的 / 编辑档案 / 会话历史」必须读数据库（`/api/profile`、`/api/onboarding/save`），不要用 `onboarding-profile` 这类 localStorage 当档案来源
  - 专属 AI 各模式对话写入 `ha2_ai_threads`（`/api/ai/history`）。画像保存后进入「陪伴」，开场说明会继续了解用户，并邀请他讲故事、感情和过往经历。陪伴里还没有用户发言时，不要因为建档对话还在就把人送回「完善档案」
  - `/api/onboarding/save` 不得用空 `messages` 覆盖已有对话；画像 JSON 用合并，不要整份替换掉已存字段
  - ha2 **注册**与第一次填资料（网页 `BasicInfoStep`、小程序 onboarding info / 档案建设「我的」）必须收常住城市，写入 `ha2_users.profile.city`。合拍候选按同城优先排序（匹配侧确定性分，`location` 权重 0.40），不是 LLM 打分
  - **返回登录**只要账号凭据：不要城市/省份，不要 WelcomeOrbit / 产品介绍门闸（`ha2_login_welcome_seen` 已废弃）。常住城市只有一个字段：省→市级联下拉（全国地级市数据集），出现在**注册**与档案建设/「我的」，不要短名单+「其他」自由填写，也不要两个并列城市输入框。ha2 写入规范化市名 `profile.city`（去空格与尾「市」）；Harmonix 写入 `users.location`。地点是合拍确定性匹配分里最重的因素。不要只做同城排序，也不要让 LLM 打这个分或改 `pending → mutual → heartbeat → closed`
  - 「我的」人格画像要渲染建档原话、日常陪伴原话，以及档案里已经理解到的句子（ha2 `GET /api/profile` 的 `personalityPortrait`，Harmonix `GET /user/me` 的 `personality_portrait`）。只存字段或只放短标签都不算完成。不要打分，不要改关系状态
  - 「我的」只保留一处真实性资料。文件要真的上传并保存，能再打开。状态是「未提交」或「已提交待审」。照片 1–15 张，用来体现生活；和本人录像都保存后才做比对。只有 `FACE_COMPARE_URL` 返回 `{"matched": true}` 才显示「比对通过」，照片才能使用。没有比对服务时不要标成已通过。`VERIFICATION_AUTO_APPROVE` 默认关闭，且不能把照片标成已通过。
  - ha2「理想对象 / 理想女友」卡片只占一行摘要。编辑表单限制在大约 28dvh 内滚动，对话文字留在卡片下面，不要用整块资料把消息挤出屏幕

### 5f) Mistake: ha2 onboarding chat shows「暂时无法回复」during deploy

- Symptom: ha2 mini program onboarding（「开始了解你」）replies with「暂时无法回复，请稍后再试。」while progress is already 6/6; opening message still looks fine.
- Root cause: `harmonix-ha2.service` restarted while `.next` was mid-replace (`BUILD_ID` / `middleware-manifest.json` ENOENT), or briefly without host `DATABASE_URL=127.0.0.1` → `/ha2/api/llm/chat` 5xx. Opening text is local (`archiveOpeningMessage`), so only later turns fail. Client catch hid the real status.
- Prevention:
  - finish `pnpm build` (`.next` complete) **before** `systemctl restart harmonix-ha2`
  - keep `harmonix-ha2.service.d/override.conf` with `DATABASE_URL`/`REDIS_URL` on `127.0.0.1`
  - mini program should surface `err.message` (status / SSE error), not only a generic bubble
  - 「我说完了 · 生成画像」uses `/llm/summary` (has FALLBACK) and does **not** require chat replies to succeed

### 5g) Mistake: ha2 chat shows the user text and a blank assistant bubble

- Symptom: onboarding chat (and the AI tab) keeps the user's sentences, the assistant bubble stays empty. Probing `POST /ha2/api/llm/chat` from outside still streams `data: {"content":...}`.
- Root cause: SSE was split with `chunk.split("\\n")` per read. A `data:` line cut across two chunks is dropped, so the assistant bubble stays empty.
- Prevention:
  - Reassemble SSE in `readSseJson` (`projects/src/lib/read-sse.ts`) before parsing. Do not parse each chunk on its own.
  - An empty assistant turn must be removed or replaced with a visible sentence.

### 6) Mistake: editing onboarding flow without updating the full P0 demo quad

- Symptom: Welcome/Onboarding/OnboardingReview pages diverge from seed script, demo guide, and App.tsx quick users.
- Root cause: P0 introduced four tightly coupled pieces — `Welcome`, `ConsentModal`, `Onboarding` (agent-paced), `OnboardingReview` — but agents edited one in isolation.
- Prevention:
  - treat `Welcome` → `ConsentModal` → `Onboarding` → `OnboardingReview` as one atomic unit
  - any change to this flow must be reflected in `onboarding-demo.md` and client Intro/Onboarding pages together (no demo quick users)

### 7) Mistake: adding fixed-step logic back to agent-paced onboarding

- Symptom: onboarding reverts to a rigid 5-question script instead of open dialogue with nudge chips.
- Root cause: old pattern was 5 hard-coded steps; P0 replaced it with open-ended flow.
- Prevention:
  - `Onboarding` must never enforce a fixed question sequence
  - extract /「生成画像」must only enable when `can_extract` (Harmonix: covered_topics ≥ 4 OR message_count ≥ 8; ha2 local: same, **user** messages only, **and at least 4 user turns** unless all 6 facets). Do not look fully enabled after 1–2 turns. The percent is detail probes (24), not facets/6; early extract does not wait for 100%. Incomplete: **do not render a tappable CTA** — muted hint「再聊几轮后可生成画像（细节 n/24）」. Ready: button「我说完了 · 生成画像」. Opening assistant text must never count as coverage.
  - nudge chips are suggestions only (max 2 per turn); user is never forced to use them

### 7d) Mistake: onboarding uses only one question style

- Symptom: the personal 社交 agent either quizzes personality items from the first turn, or later refuses direct questions and only asks for stories.
- Root cause: the prompt treated story invites and direct profile questions as mutually exclusive.
- Prevention:
  - opening still starts with one simple, concrete question (近况 / 普通的一天); do not dump a full personality questionnaire in the first turn
  - both ways stay available: invite one story at a time (人生经历, 需要什么, 怎么说话) or ask one direct question that fills an uncovered facet (性格, 优缺点, 理想对象, 分歧处理, 家庭期待, 怎么看自己)
  - one question per turn; do not drop direct questions
  - ha2 100% is 24 detail probes (`ARCHIVE_PROBES`), one substantial user reply credits one probe. The next turn asks the next unanswered probe as a single concrete follow-up. Do not restore a 6/6 percent. Early「生成画像」still uses `archiveCanExtract` and does not wait for 100%. Probe product order after basic info（self discovery，非婚恋咨询）：首次对话从愿意聊的地方开始（默认推荐 crush/心动与审美；可选 past / future / understood + 我想聊别的 / 暂时跳过；首次对话禁问收入/房车/父母职业）→ 合拍式场景提问 → other（keep 24 ids; 前 4 为 `rel_person`/`rel_past`/`life_weekend`/`rel_care`；retarget `ask` copy only, do not invent a 25th probe; never surface 传统vs合拍对照给用户）.
  - if the user only gives a label, ask for a concrete episode or one follow-up direct question
  - prompt version is `story_and_direct_v4` (`onboard_chat_service`); ha2 uses the same shape in `buildArchiveSystemPrompt` (web `projects/src/lib/ai-tab.ts` and mini `projects/miniprogram/utils/aiTab.ts`); iOS realtime uses `buildOnboardingSystemRole`
  - extraction (`user_modeling._build_onboarding_prompt`, ha2 `/llm/summary`) may infer traits and explanations from stories and direct answers; it must not emit match scores, rankings, or state transitions
  - demo users `101~105` were removed; paste answers in `docs/onboarding-demo.md` are sample dialogue only

### 7b) Mistake: virtual ideal girlfriend as fixed persona / fake match data

- Symptom: AI Tab「理想对象」像固定模板人设陪聊，或把上传/建档失败当成成功；女用户仍看到「理想女友」文案/人设；性格与档案理想对象画像脱节。
- Root cause: invented template personality chips; ignored onboarding `ideal_partner_profile` (and related archive pillars); UI/prompt ignored `users.gender`.
- Prevention:
  - mode key is `ideal_girlfriend`; store in `user_ideal_girlfriend_profiles` + chat `ai_sessions.mode=ideal_girlfriend`
  - **ha2** (web `projects/src/app/ai` + `projects/miniprogram`): localStorage `ha2_ideal_gf_profile` + `/llm/chat` with `buildIdealGirlfriendSystemPrompt` — still must ground on archive ideal portrait via `deriveSuggestionsFromLocalProfile`; no Harmonix match scoring
  - **初始人设必须来自**档案 `ideal_partner_profile`（外貌/性格/学历/地域等）；优先级/自我画像仅辅助；`GET/PUT /ideal-girlfriend/profile` 返回 `portrait` / `suggested_*` / `effective_*`；`apply_portrait=true` 或空性格时填入 suggested
  - ready = 有非空 `ideal_partner_profile` + 有效描述；画像不足返回明确错误 `IDEAL_GF_PORTRAIT_INSUFFICIENT`（勿静默模板人设）；ha2 本地同门槛（无画像不可保存进入互动）
  - 用户仍可补充描述/照片；system prompt 须写明性格来自理想对象画像并禁止编造模板人设
  - 上传照片：`POST /ideal-girlfriend/photo` → 公开对象存储 URL；客户端把头像用于虚拟人展示；prompt 写明「外貌参考来自用户上传照片」且**不是真人**；v1 **不做** face-swap / 视频管线
  - `DELETE /ideal-girlfriend/photo` 清除档案 `photo_url`；聊天气泡用照片作 AI 头像
  - chip/page/system prompt follow gender: male→理想女友, female→理想男友, unknown/other→理想对象 (accept male/female/男/女)
  - never score/rank/transition matches; surface upload/AI errors explicitly

### 7c) Mistake: improvement confirm stops at copy without tasks / wrong lineage

- Symptom: user confirms 提升计划 but only sees a confirmation sentence; no checklist or progress; or tasks look like generic templates unrelated to archive.
- Root cause: confirm generated growth_plan only; clients did not render or update tasks; seeds ignored self weaknesses / ideal attraction traits.
- Prevention:
  - `confirm_plan` must return `tasks[]` + `progress`; clients show checklist
  - initial goals/tasks MUST derive from `self_profile` weaknesses + traits needed to attract `ideal_partner_profile` (`derive_seed_focus_from_archive`); LLM may refine wording only
  - complete/feedback via deterministic `PATCH /improvement/tasks/{id}` (LLM must not set done)
  - AI failures on confirm → prefer archive-seeded tasks if available; else explicit 503, no fake progress

### 7d) Mistake: 提升计划 chip is always on, or its copy is one fixed script

- Symptom: AI Tab shows 提升计划 before the user has talked about a shortcoming or received a practiceable rejection; or every user gets the same plan text.
- Prevention:
  - Hide the chip until `plan_offer` / `hx_plan_offer_v1` is set. Gate is `extract_own_growth_focus` (user turns only) or `judge_rejection_for_growth` (practiceable clause only). Logistics-only rejections stay hidden.
  - Plan why/how/benefits/tasks quote that excerpt (`user_focus` / `coachingFromFocus`). Do not hardcode one unrelated script. Archive-seeded tasks are the fallback when there is no excerpt.
  - The gate is deterministic. LLM may explain or suggest. It must not score, rank, or move `pending → mutual → heartbeat → closed`. Do not seed a fake demo rejection to force the chip on.

### 8) Mistake: P1 sub-tab "收到的心动" backed by wrong endpoint

- Symptom: received-interests list is empty or returns the wrong user's data.
- Root cause: reusing the main match list endpoint instead of the dedicated received-interests endpoint.
- Prevention:
  - "收到的心动" must call `GET /api/v1/match/received-interests` exclusively
  - "已表达" must call `GET /api/v1/match/expressed-interests` (fallback: local `confirmed_by_me`)
  - main match list (`GET /api/v1/match/`) is for "合拍候选" only (filter out confirmed/declined)
  - never merge received into the candidate list query; ha2 uses local `/api/match/candidates` + crush `interested` for expressed

### 8b) Mistake: confusing match billing refund promises

- Symptom: users think ¥500 lifetime includes the same unmarried full-refund as ¥2000.
- Prevention:
  - Plan A `guarantee_3y` (¥2000): covers match photo/view/add for 3 years; refund is **UI/product promise + 待人工**, never fake auto bank refund.
  - Plan C `lifetime` (¥500): covers match use long-term; **explicitly no refund promise**.
  - Plan B ¥10/action: per-candidate photo unlock or add-match slot; waived while A/C active.
  - Always label demo payments as 演示支付 / demo, not WeChat Pay, unless real pay is integrated.

### 8a) Mistake: match upsert wiped seeded/LLM reasons and stalled 合拍列表

- Symptom: after `seed_demo.py`, `GET /match/` hangs 30–90s+ even though DB rows exist; logs show repeated `llm.generate` / Responses empty-text fallbacks.
- Root cause: `_upsert_match` rewrote `ai_reason_text` to the English `"Overall compatibility…"` stub on every list refresh, so `_generate_ai_reason` re-ran for each candidate.
- Prevention:
  - upsert may refresh score/breakdown, but must not replace non-deterministic (seed/LLM) reasons
  - deterministic stubs use Chinese prefix `"规则估算："` (legacy English `"Overall compatibility"` still recognized); seed reasons must not start with either
  - demo login allowlist 101–115 was removed (HX-19)
  - clients reuse a stable openid when WECHAT_* is unset; production uses real WeChat
  - demo `location` / match-card city labels stay Chinese (上海 / 北京…), not `Shanghai, CN`

### 8b) Mistake: WECHAT_* credentials break /ha web demo login

- Symptom (historical): `/ha` header buttons 101–105 failed after WECHAT_* was set.
- Resolution (HX-19): demo quick-switch and allowlist removed. `/ha` uses stable openid (dev) or real WeChat; `/ha2` uses email/password register.

### 9a) Mistake: allowing multiple concurrent 心动 partners

- Symptom: 心动 tab lists several heartbeat chats; user can confirm heartbeat on a second mutual while one is active.
- Root cause: `GET /heartbeat/matches` returned all heartbeat rows; confirm path did not check an existing active heartbeat.
- Prevention:
  - product rule: **只能有一个心动对象**
  - `decision_engine.confirm_heartbeat` / analyze: reject if either party already has another `status=heartbeat` match (`HEARTBEAT_ALREADY_ACTIVE`)
  - `GET /heartbeat/matches` returns at most one; clients also `prefix(1)` / `slice(0,1)` defensively
  - ha2 local crush: at most one `mutual` row per user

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
  - do not call `wx.onKeyboardHeightChange` / `wx.getWindowInfo` unless they exist on project `wx` typings (missing methods = 启动失败); wrap with a helper
  - do not put arithmetic / nested `a + b` in WXML `style` — preformat in TS; avoid `<page-meta>` on custom-nav chat pages unless required
  - live caption may use WechatSI when authorized; without auth, code must fall back to RecorderManager + file ASR with honest「正在聆听…」, never fake interim text

### 10b) Mistake: declaring WechatSI in `app.json` without MP plugin authorization

- Symptom: 微信开发者工具「启动失败」/「插件未授权」；ha2 / root 小程序无法编译预览。常出现在刚为实时字幕把 `plugins.WechatSI` 写进 `app.json` 之后。
- Root cause: `app.json` → `plugins` 是启动硬依赖。AppID（含 `touristappid`）未在公众平台添加同声传译插件（`wx069ba97219f66d99`）时，整包拒绝启动；运行期 `requirePlugin` 兜底来不及执行。
- Prevention:
  - **未授权前不要**声明 `plugins.WechatSI`；授权后必须写入才能 `requirePlugin` 做 interim 流式字幕
  - ha2（`projects/miniprogram/app.json`）在 AppID 已添加「微信同声传译」后应保留 `plugins.WechatSI`（`0.3.5` / `wx069ba97219f66d99`）；用 `project.private.config.json` 的真实 AppID 打开，不要用裸 `touristappid` 测插件
  - 语音路径：`requirePlugin('WechatSI')` + `getRecordRecognitionManager`（provider `wx069ba97219f66d99`）。**勿只靠 `onRecognize`**：0.3.5+ 社区反馈已失效；用短 chunk（~3s）`onStop` 累加并自动 restart 做渐进上屏，并写入对话气泡；`onStop` 无字时对该 chunk 文件 ASR
  - **根包** `miniprogram/app.json` 与 ha2 一样声明 `plugins.WechatSI`（同一调试 AppID 已授权）；未声明时 `requirePlugin` 永失败，重启也只会「正在聆听…」无边说边出字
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
  - Product UI temporarily shows **4** tabs (`专属AI | 合拍 | 心动 | 我的`); both match+chat/crush pages stay in `app.json` `tabBar.list`.

### 11b) Mistake: iOS stayed on Decision after 确认心动 / single-tab rename failed

- Symptom: both sides confirmed 心动 but user remains on Decision/Matches; or TabBar rename 合拍→心动 does not refresh.
- Root cause (historical): mutually exclusive single middle tab + SwiftUI `tabItem` cache; `selection = .relationship` no-op when already on that tab under a pushed Decision stack.
- Current product rule (all clients):
  - Show **合拍** and **心动** as separate tabs while there is no active heartbeat.
  - Once status is `heartbeat` (ha2: crush `mutual`), **hide 合拍** and select 心动.
  - Show 合拍 again when there is no active heartbeat: never started, **成功结束** (`close_reason=success`), or **一方退出** (`close_reason=exit`). Both ends are `heartbeat → closed` and are not LLM transitions.
  - One-sided FastAPI confirm that stays `mutual` does not hide 合拍.
  - Do not rely on rename-flip.

### 11a) Mistake: edited root `miniprogram/` while user was on ha2 `projects/miniprogram/`

- Symptom: screenshot still shows「录/麦/发/通话」text buttons after icon CSS landed in `miniprogram/pages/discover`; or TTS/语音改在根包后用户仍说「还是不一样」。
- Root cause: dark AI 陪伴 UI +「文字 + 语音随时聊」is **ha2** (`projects/miniprogram/pages/ai/`), not root Harmonix discover (light theme). 用户本机常开 `…/harmonix/projects/miniprogram`。
- Prevention:
  - **「小程序」默认 = `projects/miniprogram/`**（`projectname: ha2-miniprogram`，pages 首项 `pages/ai/ai`）。只有任务点名根包 / FastAPI / `harmonix-miniprogram` 才改仓库根 `miniprogram/`。
  - Match screenshot copy/theme to package before editing: dark peach → `projects/miniprogram`; light coral → root `miniprogram/`. AppID 可能相同（`wx45ce1339ec73aa2b`）— 用 `projectname` / 首页路径区分。
  - Dual-track: if task says「小程序」and screenshot is ambiguous, prefer ha2 mini; confirm only if still unclear.
  - ha2 AI Tab / onboarding chat: interim ASR streams into the **chat user bubble** (not a separate caption strip). Web Speech / WechatSI when available; else「正在聆听…」until file ASR final — never fake interim. Immersive reply uses `/tts` + energy barge-in (same as web first-clause TTS).

### 12) Mistake: editing Intro flow without treating it as an atomic unit

- Symptom: Intro steps, ConsentModal, IntroGate, and `INTRO_STORAGE_KEY` fall out of sync — e.g. gate checks a different key than what Intro writes, or modal fires at the wrong step.
- Root cause: P3 replaced `Welcome` with a 4-step `Intro`. The unit now has four tightly coupled pieces.
- Prevention:
  - Treat `Intro.tsx` (4 steps + profile form) → `ConsentModal` (Step 4 CTA) → `localStorage["harmonix_intro_seen"]` write → `IntroGate` check as one atomic unit. Any change to one must be reflected in all.
  - Also keep `harmonix_privacy_accepted` in sync: mini `app.ts` defers `wx.login` until accepted; discover gate redirects to intro if missing; Intro consent checkboxes write the flag. ha2 login/register must gate email submit the same way.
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

### 15d) Mistake: ha2 local `/api/llm/chat` 500 `__webpack_require__.add is not a function`

- Symptom: DevTools 已指向 `http://127.0.0.1:5001/api`，陪伴发「你好」仍失败；curl POST `/api/llm/chat` 返回 HTML 500 / `coze-coding-dev-sdk` + `__webpack_require__.add is not a function`.
- Root cause: custom server 默认 webpack 打包 `coze-coding-dev-sdk` 运行时不兼容。
- Prevention:
  - restart with `cd projects && HA2_USE_TURBOPACK=1 pnpm dev` (AirPlay → :5001)
  - verify `curl -N -X POST http://127.0.0.1:5001/api/llm/chat -H 'Content-Type: application/json' -d '{"system":"x","messages":[{"role":"user","content":"你好"}]}'` streams `data: {"content":...}`
  - keep `HA2_USE_WEBPACK=1` only when Turbopack cache on iCloud path is corrupted; then wipe `projects/.next`

### 15e) Mistake: `next build` Collecting page data crashes on coze SDK (`A.Q.add is not a function`)

- Symptom: `pnpm build` / `next build` fails during "Collecting page data" for API routes (`/api/supabase-config`, `/api/llm/insight`, …) with `TypeError: A.Q.add is not a function`.
- Root cause: bundling `coze-coding-dev-sdk` (or modules that top-level-import it, e.g. `supabase-client`) into the Next 16.1 server graph breaks page-data collection.
- Prevention:
  - keep `serverExternalPackages: ['coze-coding-dev-sdk', '@langchain/core', '@langchain/openai']` in `projects/next.config.ts` so the published CJS loads via Node `require`
  - `/api/supabase-config` still reads `COZE_SUPABASE_URL` / `COZE_SUPABASE_ANON_KEY` from `process.env` directly (no `supabase-client` import) with `dynamic = "force-dynamic"` + `runtime = "nodejs"`
  - do not remove those externals when adding new LLM/Supabase API routes that import the SDK
  - verify with `cd projects && NEXT_PUBLIC_BASE_PATH=/ha2 pnpm next build` past "Collecting page data"

### 15c) Mistake: Mini program「后端未接通/助手不可用」while CVM backend is healthy

- Symptom: 微信 DevTools AI Tab subtitle shows `后端未接通` or `助手不可用`; ha2 专属AI 发消息显示 `抱歉，暂时无法回复：request:fail TypeError: Failed to fetch`; `curl https://yqchen.blog/healthz`（或 `/ha2/api`）from Mac fails (TLS reset); HTTP may show Aliyun「未备案/Non-compliance ICP Filing」page.
- Root cause: domain/IP on Aliyun without completed ICP filing — **external** HTTPS is reset / HTTP intercepted. On-server `curl http://127.0.0.1:18000/healthz` and LLM health can still be ok. ha2 mini defaulting develop to production URL reproduces the same fetch failure.
- Prevention:
  - Do not “fix” miniprogram API client code first; probe `curl -v https://yqchen.blog/healthz` vs `ssh … curl http://127.0.0.1:18000/healthz`.
  - Root mini DevTools: develop 默认 `http://127.0.0.1:8000/ha/api/v1` +「不校验合法域名」; 公网 trial/release 用 `http://8.216.53.29/ha/api/v1`（nginx :80 → FastAPI :18000）。隧道：`ssh -N -L 8000:127.0.0.1:18000 root@8.216.53.29`。
  - ha2 mini (`projects/miniprogram`): 默认 `https://yqchen.blog/ha2/api`。DevTools 走本机时不校验合法域名。本机仍用设置页「使用本机」→ `http://127.0.0.1:5001/api`（`cd projects && pnpm dev`，AirPlay 时常 :5001）
  - Web `/ha`：`http://8.216.53.29/ha/`；健康检查机内 `curl http://127.0.0.1:18000/healthz`。
  - Distinguish UI: network fail → `后端未接通` / `Failed to fetch`; `/system/health/llm` returns ok:false → `助手不可用`.
  - Long-term: complete ICP 备案 or use a filed domain / tunnel (ngrok/Cloudflare) for real-device HTTPS.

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
  - do **not** render a permanent insight/facet strip with `+0` rows during voice or AI chat
  - show a transient tip only when `covered_topics` gains a new archive facet (never tip on empty / no-op / bootstrap seed)
  - auto-dismiss tip in ~2.6s; never show `+0` rows
  - bootstrap/open may suppress tip once; discovery polls must not suppress real deltas
  - **Archive progress:** ha2 web、ha2 小程序、根小程序、iOS 的「完善档案」只显示进度条和计数（ha2 为 n/24）。不要在进度和正文之间列出六切面名称，也不要介绍三支柱档案材料。切面仍用于计数、生成门槛和短暂覆盖提示。不要恢复常驻 checklist，也不要 `+0` 条。ha `frontend` Discover 这次未改。
  - apply coverage-tip rules to companion + listening + archive/onboarding voice and text surfaces (iOS / ha / ha2 / miniprogram)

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

### 20) Mistake: ha2 mobile web chat composer disappears after a few turns

- Symptom: phone browser (`/ha2` AI Tab / crush chat / onboarding chat) — after ~2 turns, input/composer is gone; user sees messages + white browser chrome gap. Onboarding voice mode may still show top「正在听取中」pill while bottom mic/controls are missing.
- Root cause (compound):
  1. Chat shell used `h-screen` / nested bare `100dvh` + `flex-1 overflow-y-auto` **without** `min-h-0`. Flex default `min-height: auto` lets the message list grow past the viewport and pushes the composer below (often under fixed `BottomNav` or clipped by `overflow-hidden`).
  2. `MessageList` / crush chat called `scrollIntoView` on a sentinel — that walks **ancestors** and can scroll the document, sliding the `shrink-0` composer off-screen even when the flex shell looks correct.
  3. Onboarding used the tall default `VoiceInput` (≈144px wave + label) plus listening pill + progress; non-shrinking chrome exceeded short mobile viewports and `overflow-hidden` clipped the footer.
- Prevention (UX contract):
  - Outer shell once: height from `visualViewport.height` (fallback `100dvh`) + `overflow-hidden flex flex-col` (home / AI / crush); nested onboarding chat fills with `h-full min-h-0`, not a second `100dvh`
  - Message list: `min-h-0 flex-1 overflow-y-auto overscroll-contain` — scroll via `container.scrollTop = scrollHeight`, **never** `scrollIntoView` for chat autoscroll
  - Composer: `shrink-0` + `padding-bottom: calc(gap + env(safe-area-inset-bottom))` (add, do not `max()` with a tiny gap that loses the home indicator); onboarding voice uses compact mic (listening status stays in the top pill)
  - Header/progress: `padding-top: calc(gap + env(safe-area-inset-top))` (add inset, not `max` with a tiny gap); progress is flex `shrink-0` chrome (吸顶), not inside the message scrollport. Mini custom `nav-bar` full-bleed uses `width:100vw; left:50%; transform:translateX(-50%)` — never `margin-left:-50vw` with `left+right:50%` (breaks when parent padding is 0 and shifts the bar off the status area)
  - Keyboard: `interactiveWidget: "resizes-content"` + bind shell to `visualViewport` with **`position:fixed; top:offsetTop; left:offsetLeft; width:vv.width; height:vv.height; overflow:hidden`** (not `left:0; width:100%` — layout-viewport width clips mic/send on the right when IME shifts `offsetLeft`). Composer row: `w-full min-w-0 overflow-x-hidden`, input `min-w-0 flex-1`, action buttons `shrink-0`. Bottom padding: `calc(gap + max(0px, safeBottom - keyboardInset))` so safe-area shrinks with the keyboard instead of a binary jump that flashes the bar. On focus/IME, `window.scrollTo(0,0)` so document scroll does not flash the fixed shell. The composer is the page input itself — do not open a second text sheet (`TextInputDialog` / 「输入你想说的」). Enter sends only when the IME is not composing (`isComposing`). Mini chat: `disableScroll` + `adjust-position=false` + `wx.onKeyboardHeightChange` padding (do not rely on WeChat auto-adjust with a 100vh flex shell). ha2 小程序、根小程序、iOS 对话已经是页内输入框，不要改成点一下再弹窗。
  - Mobile web chat history must stay readable while typing: hide archive topic chips (`ha2-archive-topic-chips`) below 768px on legacy chat-step. `/onboarding` intro still hides the 「选个话题开始」 topic row; 柔和/高效 stay. Intro requires choosing gender with the existing profile options 男 / 女 / 其他 (`male` / `female` / `other`) and saves it to `ha2_users.gender` before 自我发现 chat starts. Onboarding chat shows 「对话进度」 (`n/24`), and that bar stays visible after each answer even while the mobile composer is focused. 高效 onboarding chat also shows one compact horizontally scrollable row of the 8 themes (`ha2-archive-topic-chips-main`): 个人背景 / 家庭环境 / 成长经历 / 情感经历 / 性格与沟通 / 生活方式 / 婚恋规划 / 伴侣期待. 柔和 onboarding chat still does not restore the four story-topic chips. Main bot `/ai?mode=archive` may show one compact horizontally scrollable chip row at the top (`ha2-archive-topic-chips-main`); do not restore a wrapping multi-row chip block. When the composer is focused or the keyboard is open (`data-ha2-keyboard="open"`), keep the transcript at least `8rem` and collapse extra chrome, including those chips. Do not let header + chips + progress + composer squeeze the message list into a thin strip.
  - Main bot 高效 opening must introduce the 8 direct themes and must not keep the 柔和 welcome that recommends 心动与审美 or chip-skip copy. 柔和 opening stays unchanged. Switching to 高效 replaces a leftover gentle opening; switching back to 柔和 before any user reply restores the gentle opening.
  - ha2 archive progress: infer coverage from **user** text only. Do not count the assistant opening. Percent is `n/24` detail probes (one substantial user reply credits one probe). The bar shows that count only — do not list facet names or a three-pillar intro between the bar and the transcript. Extract CTA stays hidden until `archiveCanExtract` (min 4 user turns + ≥4 topics, or 8 user turns, or all 6 facets). 100% is the full probe list, and the user can still generate the portrait earlier.
  - Root layout: `viewportFit: "cover"` so safe-area insets apply
  - Same pattern for AI Tab, crush `[id]` chat, onboarding `chat` step
  - **Also for onboarding welcome / basic-info:** do not stack Aura + dual cards + CTA inside `h-full justify-between` under the fixed `overflow-hidden` shell — the CTA is clipped and `PrivacyBadge` floating at `bottom-6` sits over the cut-off cards. Use scrollable body (`min-h-0 flex-1 overflow-y-auto`) + sticky footer CTA (`shrink-0`); prefer inline privacy hint over floating badge on gate steps. ha2 mini (`projects/miniprogram` onboarding welcome/info) mirrors the same gate-scroll + gate-footer pattern.

- For onboarding/matching/decision changes:
  - check deterministic boundary is preserved
  - check API error semantics are intentional
  - update docs in `docs/` if behavior changed
- For demo changes:
  - update scripts + UI quick users + demo guide as one unit

### 21) Mistake: mini program cold start creates a new Harmonix user

- Symptom: user fills intro + onboarding, portrait is generated, then reopening the mini program shows an empty profile and they type everything again. Older rows are still in Postgres under the previous `user_id`.
- Root cause (stacked):
  1. `app.ts` `onLaunch` called `store.reset()` → `wx.clearStorageSync()`, dropping the JWT, intro flag, and privacy flag.
  2. develop login used a new `demo_` + random openid every launch. trial/release sent a fresh `wx.login()` code.
  3. Live API at `http://8.216.53.29/ha/api/v1` has no `WECHAT_*`, so `_exchange_code_for_openid` stores `code` as `users.openid`. A different code inserts a new user (`identity_mode=dev_openid`). Traits (`user_traits`), relationship profile, and `ai_turns` stay on the old id. Redis `onboard_session:{user_id}` is not deleted; it is simply no longer loaded.
- Prevention:
  - reuse the saved JWT across launches; do not clear storage on `onLaunch`
  - persist one `harmonix_stable_openid` and resend it while `identity_mode` is not `wechat`
  - develop must not mint a new openid per launch
  - `identity_mode=wechat` means the openid comes from jscode2session; do not reuse the one-time js code
  - do not mint a new openid per launch; never reintroduce seeded 101–115

## Fast verification list

- run `make verify` (backend `@pytest.mark.smoke`) before claiming verification — see `docs/verification.md`
- ha2 Next (`projects/`) changes: run `bash projects/scripts/verify.sh`; before deploy run production `next build` + `tsup`; after deploy run read-only `bash projects/scripts/verify-deploy.sh`; follow `.opencode/skills/harmonix-ha2-verify/SKILL.md` / `harmonix-ha2-deploy/SKILL.md`
- backend starts and responds
- onboarding endpoint returns expected status (success or explicit AI unavailable)
- matches endpoint returns ranked candidates
- confirm + heartbeat transitions still work
- docs references are not stale
