# ADR-001: Use `ai_sessions` and `ai_turns` as the canonical AI conversation ledger

## Status

Accepted

## Date

2026-04-26

## Context

Harmonix currently has multiple AI chat storage paths with overlapping product scope:

- onboarding chat history in `onboard_chat_service`
- companion chat history in `companion_service`
- voice history in `voice_sessions` and `voice_turns`

This causes product and engineering problems:

- users experience fragmented AI continuity across text and voice entry points
- iOS screens take on conflicting responsibilities because each entry point can only see its own history
- backend services duplicate session/history responsibilities while also owning mode-specific prompting and orchestration
- future expansion risks creating yet another independent chat ledger

The product direction is to treat AI as one continuous companion. Text and voice are input channels, not separate conversation products. Onboarding is a guided mode inside that unified AI relationship, not a permanently isolated chat system.

We need a neutral, future-proof canonical ledger that can support:

- onboarding
- general companion chat
- listening record flows
- future AI entry points that do not exist yet

## Decision

Create a new canonical AI conversation ledger with two neutral tables:

- `ai_sessions`
- `ai_turns`

These become the only long-term source of truth for AI conversation history.

Design rules:

- text and voice turns both write into `ai_turns`
- onboarding, companion, and listening-record remain explicit modes, but they share the same ledger
- voice remains a realtime control plane, not a separate canonical history system
- onboarding and companion services may keep mode-specific prompting, extraction, and orchestration logic, but they must stop owning independent canonical history stores

The iOS product model follows the same rule:

- one unified chat history surface
- one live voice surface for realtime interaction and subtitles
- no second history page inside voice UI

## Alternatives Considered

### 1. Keep separate ledgers and add sync bridges

Pros:

- less schema change up front
- can preserve each existing service with minimal structural change

Cons:

- creates permanent synchronization complexity
- makes correctness depend on adapter coverage and write ordering
- encourages future duplication because each new feature can justify its own ledger plus bridge
- keeps UI responsibilities blurry because there is still no single source of truth

Rejected because the architecture would remain conceptually broken even if the first bridge worked.

### 2. Reuse `voice_sessions` and `voice_turns` as the canonical ledger

Pros:

- fewer immediate backend changes than creating a new neutral model
- voice already supports committed turn storage and lifecycle operations

Cons:

- naming is wrong for the long-term product model because not all canonical conversation turns are "voice"
- would leak transport-specific assumptions into the long-term domain model
- future agents would continue stretching a voice-specific schema into a general AI ledger

Rejected because the long-term naming and boundary would be misleading and expensive to clean up later.

### 3. Keep onboarding and companion fully isolated forever

Pros:

- preserves current service boundaries
- no migration work in the short term

Cons:

- directly conflicts with the product goal of one continuous AI relationship
- guarantees fragmented history and repeated UI problems

Rejected because it does not meet product requirements.

## Consequences

### Positive

- one canonical AI history model across text and voice
- clearer product mental model for users and engineers
- clearer page responsibility split on iOS
- future AI features can extend one stable architecture instead of inventing another one

### Negative

- requires multi-phase backend and iOS migration work
- current onboarding, companion, and voice services need adapter or refactor work during transition
- documentation must distinguish clearly between current implementation and target architecture to avoid confusion during migration

### Required follow-up

- write `docs/ai-conversation-architecture.md`
- update `docs/system-context-l1.md`
- update `docs/system-context-l2.md`
- update `docs/voice-control-plane.md`
- update `docs/agent-error-prevention.md`
- implement the migration plan in `docs/ai-conversation-convergence-task-list.md`
