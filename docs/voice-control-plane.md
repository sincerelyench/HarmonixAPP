# Voice Control Plane API (Provider-Agnostic)

This document defines the backend control plane for realtime voice.

Important migration note:

- today, the current voice implementation persists through `voice_sessions` and `voice_turns`
- accepted target architecture is to move long-term canonical AI history to neutral `ai_sessions` and `ai_turns`
- `/api/v1/voice/*` should remain the realtime voice control plane, not the long-term product-wide history model

Goals:
- Keep low latency by allowing client direct provider audio connection.
- Keep backend as source of truth for realtime voice lifecycle facts and memory flywheel integration.
- Avoid provider lock-in by stabilizing backend ingest contracts.

## Architecture Boundary

- Audio execution plane: iOS `<->` provider realtime.
- Control and memory plane: iOS `<->` Harmonix backend `/api/v1/voice/*`.
- Current persisted facts in backend voice implementation:
  - `voice_sessions`
  - `voice_turns`
  - `user_memories`
  - `user_memory_summaries`
- Target architecture boundary:
  - canonical product-wide AI history should converge to `ai_sessions` + `ai_turns`
  - `/api/v1/voice/*` should feed that canonical ledger instead of defining a separate product history silo

### Historical Note: `/api/v1/realtime/ws`

- `/api/v1/voice/*` is the canonical provider-agnostic control plane for direct-connect clients.
- `/api/v1/realtime/ws` has been removed to avoid dual-path ambiguity.
- All realtime voice lifecycle and committed voice-turn ingest must flow through `/api/v1/voice/turns` and `/api/v1/voice/session/finalize`.

## Endpoints

### 1) Bootstrap Session

- Method: `POST`
- Path: `/api/v1/voice/session/bootstrap`
- Auth: Bearer token required

Request body:

```json
{
  "mode": "companion",
  "match_id": null,
  "provider": "doubao-realtime"
}
```

Response body:

```json
{
  "session_id": "vs_...",
  "mode": "companion",
  "provider_session": {
    "provider": "doubao-realtime",
    "connection_mode": "client_managed_sdk",
    "ws_url": "wss://openspeech.bytedance.com",
    "ws_uri": "/api/v3/realtime/dialogue",
    "app_id": "...",
    "app_key": "...",
    "access_token": "...",
    "resource_id": "volc.speech.dialog",
    "start_engine_payload": {
        "dialog": {
          "bot_name": "合拍语音助手",
          "extra": {
            "model": "1.2.1.1",
            "input_mod": "default"
          }
        },
      "asr": {
        "audio_info": {
          "format": "pcm",
          "sample_rate": 16000,
          "channel": 1
        },
        "extra": {
          "end_smooth_window_ms": 1800,
          "enable_custom_vad": true
        }
      },
      "tts": {
        "speaker": "zh_female_vv_jupiter_bigtts",
        "audio_config": {
          "format": "pcm_s16le",
          "sample_rate": 24000,
          "channel": 1,
          "speech_rate": 0,
          "loudness_rate": 0
        }
      }
    },
    "session_token": null,
    "expires_at": null,
    "provider_session_id": null
  },
  "memory_context": {
    "summary_text": "- 偏好: ...",
    "memory_version": 4,
    "trait_freshness": ""
  },
  "system_policy": {
    "reply_style": "warm_concise",
    "interruptible": true,
    "no_scoring": true
  },
  "conversation_context": null
}
```

Bootstrap `conversation_context` rules:

- `onboarding`: always includes opening + `covered_topics` / phase / `can_extract`
- `listening_record`: includes shared user-level `covered_topics` when onboarding state exists, plus opening that points users to「我说完了」
- `companion`: includes shared `covered_topics` **only when** matching archive is still incomplete; otherwise `null` (free-form companion)

Provider bootstrap hard requirement:

- If any required realtime-dialogue provider field is missing (`ws_url`, `ws_uri`, `app_id`, `app_key`, `access_token`, `resource_id`), backend must return `503 PROVIDER_NOT_CONFIGURED`.
- Doubao iOS SDK path should use backend-provided `start_engine_payload` with `SEDirectiveStartEngine`, instead of constructing ad hoc `StartSession` payloads on-device.
- `start_engine_payload` is transport-safe for the realtime dialogue transport (`onboarding` / `companion` share the same payload).
- `listening_record` uses SAUC streaming ASR direct websocket transport instead, so it does not return `start_engine_payload` and requires `DOUBAO_SAUC_ASR_*` config.
- SAUC bootstrap requires `ws_url`, `api_key`, and `resource_id`; missing any of them must return `503 PROVIDER_NOT_CONFIGURED`.
- Newer SAUC console flow uses `DOUBAO_SAUC_ASR_API_KEY` as `X-Api-Key` and websocket headers `X-Api-Key`, `X-Api-Resource-Id`, `X-Api-Request-Id`, `X-Api-Sequence: -1`.
- iOS must not enter fake listening state when bootstrap fails.

### 显式分段语音 fallback

- `companion` / `onboarding` 的 realtime bootstrap 或连接失败后，iOS 只展示切换入口，不自动伪装成功。
- 用户明确切换后，客户端以 `provider=doubao-segmented` 调用 `/voice/session/open`。
- 每段流程为：本地录音 → 文件 ASR `/ai/speech-to-text` → `/voice/text-turn` → 文字回复。
- iOS 为每次 `/voice/text-turn` 生成稳定 `turn_id`，失败重试沿用该 ID；后端直接重放已提交结果。
- 当前版本不承诺分段 TTS；AI 文字必须先可见，ASR 或回复失败都显示真实错误。
- 逻辑 mode 仍保持 `companion` / `onboarding`，不得改成 `listening_record`。
- fallback 与 realtime 复用 `voice_sessions`、`voice_turns` 及 `ai_sessions`、`ai_turns`，不新增历史账本。

### 1.5) Open Logical Session (No Provider Re-Bootstrap)

- Method: `POST`
- Path: `/api/v1/voice/session/open`
- Auth: Bearer token required

Purpose:

- open a backend logical voice session for a target mode without reissuing provider connection metadata

Request body:

```json
{
  "mode": "companion",
  "match_id": null,
  "provider": "doubao-realtime"
}
```

Response body:

```json
{
  "session_id": "vs_...",
  "mode": "companion",
  "conversation_context": null
}
```

Rules:

- `mode=onboarding` returns onboarding `conversation_context` (`opening_message`, `covered_topics`, `can_extract`, `phase`, `message_count`)
- `mode=listening_record` returns `conversation_context` with shared user-level `covered_topics` when onboarding state exists (read-only; no new onboarding session)
- `mode=companion` returns `conversation_context` with shared `covered_topics` **only when** the user's matching archive is still incomplete (`onboarding_stage` not yet extracted/active); after archive completion it returns `null` so companion stays free-form
- this endpoint does not return provider auth/bootstrap payload

### 2) Commit Turn

- Method: `POST`
- Path: `/api/v1/voice/turns`
- Auth: Bearer token required

Rules:
- Only committed/final turn payload is accepted.
- Idempotency key is `(session_id, turn_id)`.
- Same key + same payload => idempotent success.
- Same key + different payload => `409 TURN_CONFLICT`.
- 镜像到 `ai_turns` 时，user / assistant 使用由源 voice turn 稳定派生的不同 ID；重放不会重复历史。

Request body:

```json
{
  "session_id": "vs_...",
  "turn_id": "turn_0008",
  "sequence_no": 8,
  "user_transcript_final": "我最近有点焦虑...",
  "assistant_response_final": "你更在意节奏是否被尊重...",
  "interrupted": false,
  "started_at": "2026-04-23T10:00:01Z",
  "ended_at": "2026-04-23T10:00:10Z",
  "provider_meta": {
    "provider": "doubao-realtime",
    "latency_ms": 620
  }
}
```

Response body:

```json
{
  "session_id": "vs_...",
  "turn_id": "turn_0008",
  "accepted": true,
  "extraction_status": "pending",
  "memory_version": 4
}
```

### 3) Finalize Session

- Method: `POST`
- Path: `/api/v1/voice/session/finalize`
- Auth: Bearer token required

Request body:

```json
{
  "session_id": "vs_...",
  "reason": "user_ended"
}
```

Response body:

```json
{
  "session_id": "vs_...",
  "status": "finalized",
  "memory_version": 5,
  "summary_text": "本次会话重点: ..."
}
```

### 4) Get Session Detail

- Method: `GET`
- Path: `/api/v1/voice/session/{session_id}`
- Auth: Bearer token required

Response includes session metadata, memory summary snapshot, and recent committed turns.

## Data Policy (Hard Rules)

Allowed ingest:
- `user_transcript_final`
- `assistant_response_final`
- `interrupted`
- `started_at` / `ended_at`
- provider latency metadata

Not allowed ingest:
- audio chunks
- partial transcripts
- token deltas

Memory write policy:
- Long-term memory is written from committed turns only.
- Interrupted unfinished assistant output should not become long-term memory content.

Canonical history migration policy:

- In the target architecture, committed voice turns should also be written into the unified AI conversation ledger.
- Partial subtitles remain presentation-only and must not become canonical history rows.

Live caption UX (clients): interim ASR text is UI-only; companion/onboarding/listening tips on newly covered facets are also presentation-only.

## Error Semantics

- `PROVIDER_NOT_CONFIGURED` (503)
- `PROVIDER_UNAVAILABLE` (503)
- `VOICE_SESSION_NOT_FOUND` (404)
- `VOICE_SESSION_CLOSED` (409)
- `TURN_CONFLICT` (409)
- `TURN_TIME_INVALID` (422)

## Provider Auth (Doubao Interim)

Current practical strategy:

- Use backend-issued provider auth metadata in `/voice/session/bootstrap`.
- iOS keeps provider auth values in-memory for the active session.
- Do not persist provider auth values to disk by default.
- Use token-based provider auth path for direct-connect.

Security note:

- This is an interim compromise, not equivalent to a true provider-issued short-lived session token.
- Future upgrade target: replace `app_key` and long-lived `access_token` in app-facing payload with provider short-lived `session_token` when available.

## iOS Integration Checklist

1. Call bootstrap and persist `session_id`.
2. Connect provider realtime channel using bootstrap metadata.
3. For each completed turn, post `/voice/turns` once with final text.
4. On app exit or conversation end, call `/voice/session/finalize`.
5. On resume, call `/voice/session/{session_id}` for session state recovery.

## Product Boundary Reminder

- Voice UI may show realtime subtitles and live interaction state.
- Voice UI should not be treated as the long-term canonical history surface.
- Full conversation history belongs in the unified chat product surface backed by the canonical AI ledger.
