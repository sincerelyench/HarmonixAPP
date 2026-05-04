# Harmonix (合拍实验室) System Context L1 (Token-Minimized)

Purpose: ultra-compact context for agents before coding.

## Product

- Chinese name: 合拍实验室 / English name: **Harmonix**
- Domain: serious relationship matching + AI coaching MVP
- Core path: Intro (4-step, forced on first launch) → Onboarding (counsellor-paced) → OnboardingReview → Matches → mutual confirm → heartbeat
- Navigation: 3-tab mutually exclusive — AI | 合拍 (no heartbeat) or AI | 心动 (heartbeat active) | 我的
- Welcome page: **deleted** (P3). Replaced by Intro Step 4 (profile form + ConsentModal).

## LLM Boundary

- LLM allowed only for:
  - trait extraction
  - explanation generation
  - chat suggestion (onboarding counsellor + companion chat)
- LLM not allowed for scoring/ranking/state transitions

## Runtime Stack

- Backend: FastAPI async (`backend/app`)
- Data: PostgreSQL + pgvector, Redis, MinIO
- Frontend: React + TypeScript (`frontend/src`)
- iOS app: native iOS client (active client target)
- Mini Program: native WeChat + TypeScript (`miniprogram/`, legacy unless explicitly requested)
- Active debug client: iOS real device (network assumptions must follow device constraints)
- AI providers: Doubao only (Ark for chat/embedding, Speech for ASR/realtime)
- Embedding dimension baseline: `2048`

## Critical Services

- `backend/app/services/user_modeling.py`: onboarding trait extraction + embedding update
- `backend/app/services/match_engine.py`: deterministic scoring + match upsert + received-interests query
- `backend/app/services/decision_engine.py`: heartbeat eligibility and transition rules
- `backend/app/services/llm_service.py`: structured output and generation wrapper
- Current pre-convergence chat services:
  - `backend/app/services/onboard_chat_service.py`: counsellor-paced onboarding chat (current implementation, transitional)
  - `backend/app/services/companion_service.py`: free-form companion chat (current implementation, transitional)
  - `backend/app/services/voice_ledger_service.py`: voice session/turn ledger (current implementation, transitional)
- Target architecture: unify canonical AI history under `ai_sessions` + `ai_turns`; do not treat current split ledgers as the long-term model

## Critical Rules

- Matching score must stay deterministic and auditable
- Heartbeat eligibility = score + stage + status rules (no LLM decision)
- API errors should be explicit and front-end friendly
- Do not silently degrade critical paths without clear product intent
- Current migration note:
  - existing onboarding/companion/voice stores are still separate in code today
  - future work must converge canonical history into `ai_sessions` + `ai_turns`
  - do not add another independent AI chat ledger

## Demo Defaults

- Quick users in UI: `101~105`
- Seed data script: `backend/scripts/seed_demo.py`
- Demo flow script: `backend/scripts/demo_three_users_flow.py` (5 users)

## Read Order for Agents

1. `docs/agent-error-prevention.md`
2. `docs/system-context-l1.md` (this file)
3. `docs/system-context-l2.md`
4. task-specific code
