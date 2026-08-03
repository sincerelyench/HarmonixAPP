# AI Conversation Architecture

## Purpose

Define the target architecture for unified AI conversation across iOS and backend, while making the current migration state explicit.

This document is the authoritative answer to two questions:

1. Where should canonical AI conversation history live?
2. How should new AI features integrate without creating another isolated chat system?

## Status

- Target architecture: accepted
- Current implementation: still in migration
- Detailed execution checklist: `docs/ai-conversation-convergence-task-list.md`
- Architecture decision: `docs/decisions/ADR-001-unified-ai-session-ledger.md`

## Product Model

Harmonix should behave like one continuous AI companion, not multiple unrelated chat tools.

Therefore:

- text and voice are input channels, not separate products
- onboarding is a guided conversation mode, not a separate long-term chat store
- history belongs to one unified AI conversation surface
- voice UI is a realtime interaction layer, not a second transcript/history page

## Current State

The current codebase still contains multiple history systems:

- onboarding history in `onboard_chat_service`
- companion history in `companion_service`
- voice history in `voice_sessions` and `voice_turns`

This current state is transitional, not the intended long-term architecture.

Agents must not treat these parallel ledgers as a pattern to extend.

当前已完成的收敛能力：

- voice committed turn 会镜像到 `ai_sessions` / `ai_turns`
- canonical `turn_id` 支持同 ID 同内容幂等重放；同 ID 不同内容返回显式冲突
- voice 的 user / assistant canonical turn ID 由源 `voice_turn_id + role` 稳定派生
- 分段语音 fallback 继续复用同一 voice control plane 和 canonical ledger，不创建新历史表

## Target State

Canonical AI conversation history must live in:

- `ai_sessions`
- `ai_turns`

These become the only long-term source of truth for AI conversation turns.

All AI modes write to the same canonical ledger:

- `onboarding`
- `companion`
- `listening_record`

Future modes should also reuse this ledger unless a new ADR explicitly approves a different model.

## Core Principles

### 1. One canonical ledger

- There must be exactly one canonical AI conversation history source per conversation.
- No new AI feature may introduce its own long-term chat ledger.

### 2. Separate domain model from transport model

- canonical conversation storage is a domain concern
- voice bootstrap/realtime transport is an execution concern
- provider-specific voice integration must not define the long-term history schema

### 3. Mode-specific logic is allowed

Different modes may still have different:

- system prompts
- extraction logic
- progress heuristics
- UX presentation

But they must not own separate canonical history stores.

### 4. Final committed turns only

Canonical turns should store final committed content, not partial noise.

Allowed canonical turn inputs:

- final text messages
- final user voice transcript
- final assistant response

Not canonical history:

- audio chunks
- token deltas
- temporary subtitle partials

## Backend Architecture

### Canonical tables

`ai_sessions`

- stable session container for a user conversation
- explicit mode and lifecycle fields
- future-safe metadata field for additive evolution

`ai_turns`

- final committed ordered turns
- supports both user and assistant roles
- supports channel metadata such as `text` and `voice`

### Service responsibilities

Canonical conversation service should own:

- session create/resume/list/get
- turn append/list
- ordered history retrieval
- canonical continuity rules

Mode-specific services should own only mode-specific behavior:

- `onboard_chat_service`: onboarding guidance, topic coverage, extract readiness
- `companion_service`: reply generation and memory-aware prompt construction
- `voice` control plane: realtime bootstrap/commit/finalize lifecycle

### AI 能力网关

`backend/app/ai/` 是 provider-neutral 薄层：

- 通过 `purpose` 策略选择模型、token 上限和超时
- 默认 `DoubaoAdapter` 复用现有 chat、embedding、ASR 和 realtime session 实现
- 网关不保存 session、history、score 或状态机结果
- 新 Provider 只能新增 adapter；不得复制业务编排和历史账本

### Memory boundary

Long-term memory extraction and summary refresh should continue to derive from committed final turns only.

This preserves the current deterministic and safety boundary:

- LLM can extract and explain
- LLM must not perform matching or state transitions

## API Architecture

### Canonical conversation API

The backend should expose a neutral conversation API for canonical history operations.

Preferred naming direction:

- `/api/v1/conversation/*`

This API should eventually own:

- session listing
- session detail/history
- append text turn
- resume current session

### Voice control plane API

`/api/v1/voice/*` remains valid, but only as the realtime voice control plane.

Its role is:

- bootstrap provider session metadata
- accept committed voice turn payloads
- finalize voice lifecycle

Its long-term role is not:

- being the only canonical history source
- defining the primary user-visible conversation model

## iOS Architecture

### Unified chat page

The iOS app should expose one primary AI conversation page that:

- displays canonical history
- supports text input
- serves as the visible continuity surface across onboarding and ongoing AI use

### Voice page

`VoiceChatView` should become a live voice experience page only.

It should show:

- realtime subtitles
- speaking/listening state
- minimal controls

It should not show:

- full historical message list
- a second canonical transcript view
- a second competing chat surface

### Visual rule

History belongs in the chat page.

Realtime subtitles belong in the voice page.

Do not combine them into one overloaded page.

## Migration Strategy

Migration should be phased.

### Phase 1

- accept architecture and document it
- create canonical schema and service contracts

### Phase 2

- adapt onboarding, companion, and voice writes to canonical ledger
- preserve existing product behavior while switching storage ownership

### Phase 3

- switch iOS to one unified history surface
- reduce `VoiceChatView` scope to live voice only

### Phase 4

- deprecate old independent history stores and adapters

Do not attempt a one-shot rewrite.

## Rules For Future Agents

- If a new AI feature needs history, it must use `ai_sessions` and `ai_turns`.
- If a new AI feature needs realtime audio, it may use a voice control plane, but canonical turns still belong in the unified ledger.
- If a feature seems to justify its own chat ledger, stop and write an ADR instead of implementing it directly.

## Verification Expectations

The architecture should not be considered implemented until all of these are true:

- text-first and voice-first conversations land in one canonical history
- onboarding does not disappear into a separate long-term chat silo
- leaving voice and returning to chat preserves continuity
- realtime subtitles never become the only place where user conversation history is visible
