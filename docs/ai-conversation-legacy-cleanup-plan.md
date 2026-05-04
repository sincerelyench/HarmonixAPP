# AI Conversation Legacy Cleanup Plan

## Purpose

Make the remaining split-store pieces explicit so the migration does not stall in an ambiguous half-owned state.

This document implements the cleanup/retirement planning intent described in `docs/ai-conversation-convergence-task-list.md` Task 7.2.

## Canonical Ownership

Long-term canonical AI conversation history lives in:

- `ai_sessions`
- `ai_turns`

No other onboarding, companion, or voice ledger should remain a long-term history authority.

## Current Migration Mechanism

This repository does not currently ship an active Alembic migration stack under `backend/alembic/`.

The repo-native database initialization path is currently:

- `backend/app/db/schema.sql`
- `backend/app/db/database.py:init_db()`

That means schema evolution for the current backend is being applied through the checked-in SQL schema script executed at startup, not through Alembic revision files.

Implication for future work:

- do not assume Alembic exists just because ORM models exist
- if the project later adopts Alembic, that should be a deliberate migration of the migration mechanism itself, not an implicit assumption

## Current Posture By Component

### Backend canonical components

These are the intended long-term owners:

- `backend/app/models/conversation.py`
- `backend/app/services/conversation_service.py`
- `backend/app/api/conversation.py`

Posture:

- keep
- continue extending as the neutral history surface

### Onboarding session store

Primary files:

- `backend/app/services/onboard_chat_service.py`
- `backend/app/api/user.py`

Current posture:

- transitional adapter + mode-specific state owner

What it still owns legitimately:

- onboarding guidance strategy
- extraction readiness heuristics
- onboarding-specific metadata such as `phase`, `covered_topics`, `can_extract`, `message_count`

What it should stop owning long-term:

- canonical history authority

Removal condition:

- onboarding session restore and extraction can operate directly from canonical conversation state or a thin onboarding metadata layer without Redis being treated as history authority

### Companion session store

Primary files:

- `backend/app/services/companion_service.py`
- `backend/app/api/companion.py`

Current posture:

- write-through generation/runtime adapter during migration

What it still owns legitimately:

- response generation
- prompt assembly
- memory-aware streaming behavior

What it should stop owning long-term:

- independent session ledger semantics

Removal condition:

- companion no longer exposes separate user-visible history read APIs, and `/api/v1/conversation/*` is the only public history surface

### Voice ledger store

Primary files:

- `backend/app/models/voice.py`
- `backend/app/services/voice_ledger_service.py`
- `backend/app/api/voice.py`

Current posture:

- realtime control-plane data store for the current implementation, with canonical mirror in place

What it still owns legitimately:

- realtime bootstrap/commit/finalize lifecycle
- provider/session execution facts needed by the voice control plane

What it should stop owning long-term:

- primary user-visible conversation history

Removal condition:

- voice control plane can operate without `voice_sessions` / `voice_turns` being treated anywhere as the visible history source
- any remaining provider/session lifecycle facts are either explicitly retained for transport operations or collapsed into neutral serving models

## Endpoint Posture

### Keep as long-term public surface

- `GET /api/v1/conversation/sessions`
- `GET /api/v1/conversation/sessions/{session_id}`
- related canonical conversation write/finalize endpoints

### Keep during migration as adapters or mode-specific runtime APIs

- `POST /api/v1/companion/chat`
- `/api/v1/voice/*`
- onboarding session/chat endpoints that still support extraction flow

### Already retired from public history surface

- `GET /api/v1/companion/sessions`
- `GET /api/v1/companion/sessions/{session_id}`

These legacy companion history read APIs were removed so future clients do not treat companion as a second public history product.

### Do not extend further as new canonical history APIs

- any new history-first endpoint under `/api/v1/companion/*`
- any new history-first endpoint under `/api/v1/voice/*`
- any new onboarding-specific history storage contract

## Temporary Adapters Still Present

- companion canonical-first read path with legacy service behavior still attached
- onboarding canonical restore behavior backed by onboarding-specific session logic
- voice mirror/finalize behavior that still writes through the existing voice control-plane path

## Biggest Remaining Legacy Risks

1. Canonical and legacy stores may appear equivalent, causing future work to extend both.
2. Voice control-plane facts may continue to be mistaken for the visible conversation model.
3. Onboarding Redis recovery behavior may quietly remain the de facto source of truth if canonical restore is not fully completed.

## Recommended Retirement Order

1. Finish verification that unified chat is the only visible history surface on iOS.
2. Keep `/api/v1/conversation/*` as the canonical read path for user-visible history.
3. Reduce companion endpoints to generation/runtime concerns instead of history ownership.
4. Reduce onboarding session storage to mode-state only, not history authority.
5. Explicitly decide whether `voice_sessions` / `voice_turns` survive as transport-lifecycle tables or are merged/replaced later.

## Not Yet Retired

These pieces should be treated as pending cleanup, not final architecture:

- `backend/app/services/onboard_chat_service.py` current session persistence model
- `backend/app/services/companion_service.py` current session persistence model
- `backend/app/models/voice.py` ledger naming and ownership semantics
- `backend/app/services/voice_ledger_service.py`

## Completion Rule

Legacy cleanup planning is complete only when:

- every remaining legacy table/service/endpoint is explicitly categorized as keep, adapter, or retire
- no user-visible history path has ambiguous ownership
- future agents can tell from docs alone which store is canonical and which pieces are transitional
