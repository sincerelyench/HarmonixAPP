# Voice Transport / Logical Session Split Plan

## Status

Implemented (2026-04-30)

## Date

2026-04-29

## Goal

Enable iOS voice mode switching without re-connecting to the Doubao realtime provider, while preserving the backend session semantics for:

- `onboarding`
- `companion`
- `listening_record`

This plan explicitly keeps the provider transport layer and the backend logical voice session layer separate.

## Product Decisions

Accepted product constraints for this plan:

- `listening_record` only listens and organizes records until the user taps「我说完了」; then `text-turn` returns a summarize + deepened-understanding + feedback reflection (not free-form companion chat).
- `onboarding` remains a dedicated onboarding-entry voice surface.
- `onboarding` is not shown as a top-tab mode inside the generic voice page.
- `onboarding` can only be entered from the onboarding page.
- generic voice mode switching only applies to `companion <-> listening_record`.

## Current Problem

Today, iOS mode switching triggers a full restart of the voice runtime:

1. teardown current voice runtime
2. call `/api/v1/voice/session/bootstrap`
3. start `SpeechEngine` again

This causes visible wait time because one operation currently mixes two concerns:

- provider bootstrap for the direct realtime connection
- backend voice session creation/reactivation with a persisted `mode`

As a result, a simple UX mode switch behaves like a full provider reconnect.

## Verified Current Constraints

### iOS runtime

- `VoiceChatView` currently treats mode switching as `teardown -> bootstrap -> engine.start`.
- `DoubaoEngineController` supports start/stop/interrupt/mic mute/speaker mute, but does not support swapping provider bootstrap parameters on an already-running engine.
- `OnboardingView` currently opens `VoiceChatView` without an explicit onboarding initial mode, so the entry semantics must be corrected first.

### Backend voice control plane

- `POST /api/v1/voice/session/bootstrap` currently both:
  - issues provider session metadata
  - creates/reactivates a backend `voice_session`
- backend behavior is keyed by persisted `session.mode`
- `text_turn`, mirror logic, and memory extraction all depend on that mode being correct
- `onboarding` bootstrap additionally returns onboarding-specific `conversation_context`

### Architectural guardrail

- voice remains a realtime control plane
- canonical visible history remains outside the live voice surface
- this plan must not introduce a new long-term history authority

## Design Direction

### Core split

The correct long-term split is:

1. Provider transport
2. Logical voice session

Provider transport is the direct Doubao realtime connection owned by iOS runtime.

Logical voice session is the backend control-plane session that carries:

- `session_id`
- `mode`
- `match_id`
- lifecycle status
- turn ownership
- onboarding context when applicable

### Intended behavior after the split

#### First entry into voice page

1. iOS calls provider bootstrap once
2. iOS starts `SpeechEngine` once
3. iOS opens a logical voice session for the current mode

#### Switching `companion <-> listening_record`

1. iOS does not stop the provider transport
2. iOS does not call provider bootstrap again
3. iOS opens a new backend logical voice session for the target mode
4. iOS updates local UI/runtime behavior for that mode

#### Entering onboarding voice

1. iOS enters from `OnboardingView` only
2. iOS may reuse an already-running provider transport if present
3. iOS opens an onboarding logical voice session
4. backend returns onboarding `conversation_context`

## Scope Boundary

### In scope

- avoid provider reconnect when switching `companion <-> listening_record`
- support onboarding on the same transport architecture
- keep onboarding entry constrained to the onboarding page
- preserve backend mode semantics and canonical mirroring

### Out of scope

- exposing onboarding as a top-tab inside the generic voice page
- redesigning the canonical AI history model
- changing the deterministic matching/decision boundary

## Proposed API Changes

### Keep existing endpoint

`POST /api/v1/voice/session/bootstrap`

Responsibility after refactor:

- return provider direct-connect metadata
- remain backward-compatible for existing clients during migration

Migration target:

- clients should only need this when they need provider transport bootstrap
- clients should not need this for normal mode switching

### Add new endpoint

`POST /api/v1/voice/session/open`

Purpose:

- create or reactivate a backend logical voice session without reissuing provider connection metadata

#### Proposed request

```json
{
  "mode": "onboarding",
  "match_id": null
}
```

Supported `mode` values:

- `onboarding`
- `companion`
- `listening_record`

#### Proposed response

```json
{
  "session_id": "vs_xxx",
  "mode": "onboarding",
  "conversation_context": {
    "session_id": "onboard_xxx",
    "opening_message": "...",
    "covered_topics": [],
    "can_extract": false,
    "phase": "exploration",
    "message_count": 0
  }
}
```

Rules:

- `companion` and `listening_record` may return `conversation_context = null`
- `onboarding` must return onboarding context required by the runtime
- endpoint must use the same auth and error envelope style as existing voice APIs

## Backend Refactor Plan

### Phase 1: Correct onboarding entry semantics

Before transport/session refactor, fix the iOS onboarding voice entry so it explicitly opens as onboarding mode.

Acceptance criteria:

- `OnboardingView` passes onboarding initial mode
- onboarding voice entry no longer defaults to companion mode

### Phase 2: Introduce logical session open endpoint

Add `POST /api/v1/voice/session/open`.

Responsibilities:

- create a fresh logical voice session for a target mode
- optionally attach `match_id`
- return onboarding context for onboarding mode
- not return provider auth/bootstrap payload

Acceptance criteria:

- backend tests cover `onboarding`, `companion`, `listening_record`
- existing bootstrap tests remain green

### Phase 3: Normalize provider bootstrap payload

For provider transport reuse, the provider start payload should become transport-safe across all three modes.

Target rule:

- provider bootstrap payload is no longer the source of onboarding/companion/listening-record product semantics
- those semantics move to backend logical mode handling and iOS local runtime behavior

This is the key shift that makes provider transport reuse possible.

Acceptance criteria:

- `provider_session_broker` can issue the same transport-safe payload for all voice modes, or the remaining differences are explicitly proven safe for transport reuse

### Phase 4: Preserve mode-owned backend behavior

Mode behavior must still remain mode-specific at the logical session layer.

#### onboarding

- use onboarding orchestrator/context
- preserve coverage/phase/extract rules

#### companion

- generate assistant replies normally
- mirror user + assistant turns

#### listening_record

- do not proactively reply
- mirror user-only turns

Acceptance criteria:

- voice turns continue to land in correct mode-owned sessions
- conversation mirror and memory extraction keep correct source mode semantics

## iOS Refactor Plan

### Current issue

`VoiceChatView` currently models one thing as if it were both transport and session state.

That must be split.

### New state model

#### Provider transport state

- `providerBootstrap`
- `providerConnected`
- `engineRunning`

#### Logical voice session state

- `activeMode`
- `activeSessionID`
- `onboardingContext`

### New startup flow

On first voice-page entry:

1. provider bootstrap
2. engine start
3. logical session open

### New switch flow

When switching `companion <-> listening_record`:

1. keep engine running
2. call `session/open` for the target mode
3. replace `activeSessionID`
4. update local behavior

Local behavior changes include:

- `companion`
  - speaker on
  - assistant events rendered
  - assistant turn committed
- `listening_record`
  - speaker off
  - assistant output ignored
  - user-only turn committed

### Onboarding entry rule

- `OnboardingView` may open `VoiceChatView(initialMode: .onboarding)`
- onboarding is not displayed as a mode tab inside the generic voice surface
- if onboarding voice later needs to transition into generic voice usage, that should be treated as leaving onboarding voice and opening a different logical session

## Verification Plan

### Backend

Run at minimum:

```bash
PYTHONPATH=backend .venv/bin/pytest backend/tests/test_voice_api.py backend/tests/test_provider_session_broker.py
```

Add coverage for:

- `session/open` in all three modes
- onboarding context returned from `session/open`
- provider bootstrap no longer required for mode switching

### iOS

Required checks:

1. onboarding page enters onboarding voice mode
2. onboarding voice uses onboarding context
3. generic voice page switches `companion <-> listening_record` without re-connecting Doubao
4. listening record stays silent and writes user-only records
5. companion continues speaking and writing assistant turns

### Real-device smoke checks

Must verify on real device:

1. first voice entry still connects successfully
2. switching `companion -> listening_record` does not show reconnect wait
3. switching back `listening_record -> companion` does not show reconnect wait
4. onboarding voice entry remains isolated to onboarding flow
5. returning to unified chat shows correctly separated history semantics

## Risks

### 1. Provider payload may still hide mode-sensitive assumptions

Impact:

- transport reuse may break if Doubao runtime behavior is actually sensitive to startup payload differences

Mitigation:

- normalize provider payload before removing reconnect behavior
- verify on real device, not simulator only

### 2. Old and new logical sessions may get mixed up on the client

Impact:

- turns may be committed to the wrong mode

Mitigation:

- single source of truth for `activeSessionID`
- all text/voice turn commits must read from the current logical session state only

### 3. onboarding may be accidentally downgraded into a generic voice mode

Impact:

- onboarding guidance semantics weaken

Mitigation:

- keep onboarding entry constrained to `OnboardingView`
- do not expose onboarding as a top-tab in generic voice UI

## Success Criteria

This plan is complete only when all are true:

1. `companion <-> listening_record` switch without provider reconnect
2. onboarding voice can still work under the same transport/session split architecture
3. onboarding remains entry-constrained to the onboarding page
4. backend session mode semantics stay correct
5. no new long-term history ledger is introduced

## Follow-up Note

If implementation reveals that provider payload cannot be safely normalized for transport reuse, document that explicitly and fall back to:

- logical session split first
- provider reconnect retained only where unavoidable

That fallback would still improve architecture, even if the full no-reconnect goal must be partially scoped down.
