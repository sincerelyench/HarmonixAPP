# Unified AI Conversation Convergence Task List

## Status

- Draft
- Intended as the implementation handoff checklist for future agents
- Scope is iOS + supporting backend/docs only

## Objective

Converge all AI chat experiences into one canonical conversation system.

This replaces the current split between:

- onboarding chat history
- companion chat history
- voice session history

Target outcome:

- one canonical backend ledger: `ai_sessions` + `ai_turns`
- one canonical chat history surface in iOS
- voice becomes a realtime interaction surface, not a second history page
- onboarding becomes a mode/stage of the unified conversation system, not a separate chat subsystem

## Product Rules

- There must be exactly one canonical AI conversation history source per user conversation.
- Text and voice are input channels, not separate conversation products.
- `VoiceChatView` should show realtime voice interaction and subtitles only.
- Full conversation history should be shown in the unified chat page only.
- Onboarding is a conversation mode, not an isolated chat storage system.
- LLM remains limited to extraction, explanation, and response generation. It must not make deterministic scoring or state-transition decisions.

## Current Problems

### Backend fragmentation

- `backend/app/services/onboard_chat_service.py` stores onboarding chat history separately.
- `backend/app/services/companion_service.py` stores companion chat history separately.
- `backend/app/services/voice_ledger_service.py` stores voice history separately.

### iOS fragmentation

- `ios/harmonix/harmonix/OnboardingView.swift` reads onboarding session history.
- `ios/harmonix/harmonix/VoiceChatView.swift` reads voice session history.
- Closing voice does not converge history back into a single canonical chat surface.

### UX fragmentation

- Users experience multiple incompatible AI chat surfaces.
- Voice screen currently mixes subtitles, summary, status, and message history responsibilities.
- The voice page feels like a second chat page instead of a live voice layer.

## Target Architecture

### Canonical persistence

- New tables:
  - `ai_sessions`
  - `ai_turns`

### Canonical session model

- `ai_sessions` stores the stable conversation container.
- `ai_turns` stores final committed user/assistant turns.
- A turn may carry channel metadata such as:
  - `text`
  - `voice`

### Canonical mode model

Supported conversation modes should remain explicit, but they must share the same ledger:

- `onboarding`
- `companion`
- `listening_record`

### Service roles after convergence

- `onboard_chat_service`: onboarding strategy and extraction progress only, not long-term canonical history storage
- `companion_service`: reply generation and memory-aware prompting, not long-term canonical history storage
- `voice` control plane: realtime bootstrap/turn/finalize flow, but committed turns must land in canonical `ai_turns`

### iOS page roles after convergence

- Unified chat page:
  - shows canonical history
  - supports text input
  - acts as the primary AI conversation surface
- `VoiceChatView`:
  - shows realtime subtitle experience only
  - does not show historical message bubbles
  - does not act as a second chat history page

## Non-Goals

- Do not touch `miniprogram/` in this workstream unless explicitly requested later.
- Do not change deterministic matching or heartbeat state machine behavior.
- Do not add fake/demo fallback behavior for AI-critical flows.
- Do not redesign the entire app shell before the canonical conversation model exists.

## Required Documentation Outputs

These docs should be created or updated as part of this initiative:

1. `docs/decisions/ADR-00X-unified-ai-session-ledger.md`
2. `docs/ai-conversation-architecture.md`
3. `docs/system-context-l1.md`
4. `docs/system-context-l2.md`
5. `docs/voice-control-plane.md`
6. `docs/agent-error-prevention.md`

This task list is not a substitute for those architecture documents. It is the execution checklist.

## Suggested Execution Order

1. Docs and architecture decision
2. Canonical schema and backend domain model
3. Canonical backend services and APIs
4. Legacy adapter layer for onboarding/companion/voice
5. iOS unified chat surface
6. iOS voice screen scope reduction
7. Migration verification and legacy retirement planning

## Phase 1: Documentation And Decision Record

### Task 1.1: Write ADR for unified AI session ledger

Acceptance:

- ADR explains why current multi-ledger model is being replaced.
- ADR explicitly rejects both of these alternatives:
  - keep separate ledgers plus sync bridges
  - reuse `voice_sessions` / `voice_turns` as the long-term canonical model
- ADR accepts new neutral ledger naming: `ai_sessions` / `ai_turns`.

Verify:

- Read the ADR and confirm it answers: context, decision, alternatives, consequences.

Likely files:

- `docs/decisions/ADR-00X-unified-ai-session-ledger.md`

### Task 1.2: Write canonical conversation architecture doc

Acceptance:

- Documents page responsibilities, backend boundaries, mode semantics, and migration path.
- Makes clear that voice is a transport/control-plane concern layered on top of canonical conversation storage.
- Defines the future pickup point for any new AI entry surface.

Verify:

- Another agent can answer "where should a new AI feature write history?" by reading this document alone.

Likely files:

- `docs/ai-conversation-architecture.md`

### Task 1.3: Update agent context docs

Acceptance:

- `docs/system-context-l1.md` and `docs/system-context-l2.md` no longer describe onboarding, companion, and voice as independent canonical chat stores.
- `docs/agent-error-prevention.md` adds a rule that future AI chat work must not create new independent ledgers.

Verify:

- Grep for stale wording implying separate canonical chat histories.

Likely files:

- `docs/system-context-l1.md`
- `docs/system-context-l2.md`
- `docs/agent-error-prevention.md`

## Checkpoint A

- ADR written
- architecture doc written
- context docs updated
- user reviews and confirms the architecture direction before backend changes begin

## Phase 2: Canonical Backend Schema

### Task 2.1: Define `ai_sessions` schema

Acceptance:

- New table exists with stable identifiers and lifecycle fields.
- Supports multiple modes without mode-specific schema branching.
- Supports future extensibility via metadata field(s) instead of speculative table sprawl.

Suggested minimum fields:

- `session_id`
- `user_id`
- `mode`
- `status`
- `title`
- `created_at`
- `updated_at`
- `finalized_at`
- `metadata_json`

Verify:

- Migration applies cleanly.
- ORM model loads and persists records.

Likely files:

- backend migration file(s)
- backend model file(s)

### Task 2.2: Define `ai_turns` schema

Acceptance:

- New table stores final committed turns only.
- Supports both user and assistant roles.
- Supports input channel metadata for text vs voice.
- Preserves sequencing and interruption metadata.

Suggested minimum fields:

- `turn_id`
- `session_id`
- `sequence_no`
- `role`
- `content`
- `input_channel`
- `interrupted`
- `started_at`
- `ended_at`
- `provider_meta_json`

Verify:

- Migration applies cleanly.
- Unique/index constraints support ordered turn retrieval and idempotent commit behavior.

Likely files:

- backend migration file(s)
- backend model file(s)

### Task 2.3: Add schema tests

Acceptance:

- Tests cover basic creation and ordered retrieval behavior.
- Tests cover role/channel combinations used by text and voice.

Verify:

- Run backend tests for new schema/service coverage.

Likely files:

- `backend/tests/...`

## Checkpoint B

- `ai_sessions` and `ai_turns` exist
- tests cover creation and retrieval
- no existing API path has been switched yet

## Phase 3: Canonical Backend Domain Service

### Task 3.1: Create unified conversation service

Acceptance:

- One backend service encapsulates session creation, session lookup, turn append, turn listing, and session resume.
- The service is neutral to onboarding/companion/voice UI entrypoints.

Verify:

- Unit/integration tests cover:
  - create session
  - append text turn
  - append voice turn
  - list session history

Likely files:

- `backend/app/services/...`
- `backend/tests/...`

### Task 3.2: Define canonical API contracts

Acceptance:

- New neutral API path is defined for conversation history and turn operations.
- Naming should be neutral, for example `conversation/*` or `ai/session/*`.
- Contract is documented before wide integration.

Recommended decision to confirm during implementation:

- prefer `/api/v1/conversation/*`

Verify:

- API schema and request/response models are documented and tested.

Likely files:

- backend schemas
- backend router(s)
- docs

### Task 3.3: Keep voice control-plane separate from history source of truth

Acceptance:

- `/api/v1/voice/*` remains the realtime bootstrap/commit/finalize layer.
- Voice commit/finalize behavior writes canonical turns into `ai_turns`.
- `voice_sessions` / `voice_turns` stop being treated as the long-term canonical history source.

Verify:

- Voice flow tests assert canonical ledger writes after committed voice turns.

Likely files:

- `backend/app/api/voice.py`
- voice-related service files
- tests

## Checkpoint C

- new conversation service exists
- canonical API contracts exist
- voice path can write canonical history

## Phase 4: Legacy Adapter Convergence

### Task 4.1: Adapt onboarding flow to canonical ledger

Acceptance:

- Onboarding no longer depends on an isolated canonical history store.
- Onboarding-specific metadata such as covered topics and extract readiness can still be computed.
- Extraction continues to use canonical conversation history.

Verify:

- onboarding session load and chat still work
- extraction still succeeds from unified history

Likely files:

- `backend/app/api/user.py`
- `backend/app/services/onboard_chat_service.py`
- related tests

### Task 4.2: Adapt companion flow to canonical ledger

Acceptance:

- Companion no longer owns canonical history persistence.
- Companion session listing/history endpoints are either backed by canonical service or clearly deprecated with adapters.

Verify:

- companion text chat continues to work
- history retrieval now reflects canonical ledger data

Likely files:

- `backend/app/api/companion.py`
- `backend/app/services/companion_service.py`
- related tests

### Task 4.3: Decide deprecation posture for legacy stores

Acceptance:

- It is explicit whether old stores are:
  - read-through adapters
  - write-through adapters
  - frozen and deprecated
- The chosen posture is documented.

Verify:

- docs and code comments do not contradict the migration strategy.

## Checkpoint D

- onboarding and companion write/read through canonical paths
- extraction and reply generation still work
- deprecation strategy is explicit

## Phase 5: iOS Unified Chat Surface

### Task 5.1: Define or extract unified chat page

Acceptance:

- iOS has one canonical chat history surface.
- That page can display turns from the canonical ledger.
- That page is the home for text conversation history.

Verify:

- text conversation appears in one place only
- the same canonical session is visible after returning from voice

Likely files:

- `ios/harmonix/harmonix/...`

### Task 5.2: Update navigation to treat AI chat as one product

Acceptance:

- Entry flows no longer imply that onboarding chat, companion chat, and voice chat are separate products.
- Voice entry launches the live voice surface from the unified chat flow.

Verify:

- manual navigation check across intro -> AI chat -> voice -> back

Likely files:

- `ios/harmonix/harmonix/HarmonixApp.swift`
- `ios/harmonix/harmonix/OnboardingView.swift`
- `ios/harmonix/harmonix/OnboardingReviewView.swift`
- any new unified chat view files

## Phase 6: iOS Voice Screen Scope Reduction

### Task 6.1: Remove history responsibility from `VoiceChatView`

Acceptance:

- `VoiceChatView` no longer renders canonical message history bubbles.
- `VoiceChatView` no longer renders summary card as if it were a history page.
- `VoiceChatView` is positioned as a live voice interaction page only.

Verify:

- open voice, speak, close voice, confirm the history lives in unified chat page only

Likely files:

- `ios/harmonix/harmonix/VoiceChatView.swift`

### Task 6.2: Redesign realtime subtitle presentation

Acceptance:

- Realtime subtitle UI uses a single focal layout rather than stacked cards.
- User partials and assistant live response are visually differentiated without turning into a second message list.
- The visual hierarchy feels closer to a high-quality live voice product and less like a debug console or transcript inspector.

Verify:

- manual real-device check with one short utterance and one longer utterance
- confirm page does not "explode" with multiple simultaneous content blocks

Likely files:

- `ios/harmonix/harmonix/VoiceChatView.swift`

### Task 6.3: Keep voice state UX explicit but quiet

Acceptance:

- Error states remain explicit.
- Normal listening/speaking states do not dominate the page.
- Debug traces remain hidden unless truly needed.

Verify:

- manual error path and normal path review

## Checkpoint E

- unified chat shows history
- voice page shows live subtitles only
- returning from voice preserves continuity in canonical chat

## Phase 7: Verification And Retirement Plan

### Task 7.1: End-to-end verification matrix

Acceptance:

- Verification matrix exists and is executed for:
  - text-first conversation
  - voice-first conversation
  - onboarding conversation continuing after onboarding
  - listening-record mode writing canonical turns

Verify:

- run documented backend tests
- run iOS build verification
- run manual real-device scenarios

Suggested commands:

- `PYTHONPATH=backend .venv/bin/pytest backend/tests`
- `xcodebuild -workspace "ios/harmonix/harmonix.xcworkspace" -scheme "harmonix" -sdk iphonesimulator -configuration Debug build`

Note:

- Simulator link failure from `SpeechEngineToB` is a known constraint and does not replace real-device verification.

### Task 7.2: Legacy cleanup plan

Acceptance:

- Explicitly lists what remains after migration:
  - temporary adapters
  - deprecated endpoints
  - old tables/services pending removal
- No ambiguous half-owned history path remains undocumented.

Verify:

- docs identify each remaining legacy component and its removal condition.

## Risks And Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Schema migration touches multiple active flows | High | land canonical schema first, switch readers/writers in phases |
| Old and new history paths diverge during migration | High | prefer adapter-backed convergence over long-lived dual write without clear ownership |
| Voice UI refactor accidentally weakens error visibility | Medium | keep explicit error states while removing normal-state clutter |
| Onboarding extraction loses access to needed context | High | explicitly verify extraction reads canonical history before retiring old session store |
| Future agents reintroduce another ledger | Medium | update ADR + error-prevention docs early |

## Open Decisions To Resolve During Implementation

1. Final neutral API path naming:
   - `/api/v1/conversation/*`
   - or `/api/v1/ai/session/*`
2. Whether one user should have one primary long-lived AI session by default, or multiple first-class user-visible sessions
3. Whether listening-record mode uses the same visible chat history surface or a filtered projection of the canonical ledger
4. Whether legacy endpoints stay public during migration or become thin private adapters immediately

## Handoff Notes For Future Agents

- Read order remains mandatory:
  - `docs/agent-error-prevention.md`
  - `docs/system-context-l1.md`
  - `docs/system-context-l2.md`
- Default all current client work to iOS.
- Do not touch `miniprogram/` unless explicitly asked.
- Update docs in the same task whenever behavior changes.
- Do not claim real-device verification unless it was actually run.

## Definition Of Done

This initiative is done only when all of the following are true:

- canonical AI history lives in `ai_sessions` + `ai_turns`
- onboarding, companion, and voice no longer act as independent canonical history systems
- iOS has one unified chat history surface
- `VoiceChatView` is a live voice/subtitle surface only
- architecture docs and ADRs reflect the new system clearly enough for future agents to extend it without rediscovering the design
