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
- Mini Program: native WeChat + TypeScript (`miniprogram/`)

## Critical Services

- `backend/app/services/user_modeling.py`: onboarding trait extraction + embedding update
- `backend/app/services/match_engine.py`: deterministic scoring + match upsert + received-interests query
- `backend/app/services/decision_engine.py`: heartbeat eligibility and transition rules
- `backend/app/services/llm_service.py`: structured output and generation wrapper
- `backend/app/services/onboard_chat_service.py`: counsellor-paced onboarding chat (Redis keyed by `user_id`)
- `backend/app/services/companion_service.py`: free-form companion chat (Redis keyed by `session_id` UUID — NOT user_id)

## Critical Rules

- Matching score must stay deterministic and auditable
- Heartbeat eligibility = score + stage + status rules (no LLM decision)
- API errors should be explicit and front-end friendly
- Do not silently degrade critical paths without clear product intent
- Companion service and onboarding service must stay fully isolated:
  - Different Redis key prefixes (`companion_session:` vs `onboard_session:`)
  - Different system prompts
  - Different session management (companion: UUID-keyed multi-session; onboarding: user_id-keyed single-session)

## Demo Defaults

- Quick users in UI: `101~105`
- Seed data script: `backend/scripts/seed_demo.py`
- Demo flow script: `backend/scripts/demo_three_users_flow.py` (5 users)

## Read Order for Agents

1. `docs/agent-error-prevention.md`
2. `docs/system-context-l1.md` (this file)
3. `docs/system-context-l2.md`
4. task-specific code
