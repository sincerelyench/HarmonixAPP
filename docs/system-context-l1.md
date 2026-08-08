# Harmonix (合拍实验室) System Context L1 (Token-Minimized)

Purpose: ultra-compact context for agents before coding.

## Product

- Chinese name: 合拍实验室 / English name: **Harmonix**
- Domain: serious relationship matching + AI coaching MVP
- Core path: Intro (4-step, forced on first launch) → Onboarding (counsellor-paced) → OnboardingReview → Matches → mutual confirm → heartbeat
- Navigation: 3-tab mutually exclusive — AI | 合拍 (no heartbeat / no mutual) or AI | 心动 (heartbeat active / mutual contact) | 我的；never show 合拍+心动 as two tabs
- AI Tab modes (iOS / ha / ha2 / miniprogram): 完善档案 | 陪伴 | 吸引力提升 — switchable anytime
  - Archive incomplete (`onboarding_stage` not in traits_extracted/active/completed/confirmed) → default 完善档案
  - Archive complete → default 陪伴
  - 完善档案: onboard-chat + onboarding voice (AI 倾听模式); sparse covered_topics progress
  - 陪伴: companion chat/voice (+ 倾听记录 entry); soft archive steer while incomplete
    - Archive incomplete (`needs_archive_collection`): companion + listening stay 婚恋-focused (关系期待/择偶/情感/矛盾/家庭规划) and collect facets; no unrelated chitchat
    - Archive complete: free-form emotional support / 心理按摩 OK
  - 吸引力提升 (tab short label; page title 吸引力和关系提升计划): growth plan + improvement coach (discover → confirm → coaching) on ha/miniprogram; ha2 uses local LLM coach prompts
  - Web/miniprogram voice: `/voice/session/open` + ASR + `/voice/text-turn` (not Doubao realtime WS); 「我说完了」 ends utterance and keeps session open
  - ha2 mini (`projects/miniprogram`): AI「通话」→ overlay with 陪聊/倾听 tabs (no composer mic); WechatSI interim only if plugin authorized + declared; else「正在聆听…」（勿在未授权时写 `app.json` plugins）
- Welcome page: **deleted** (P3). Replaced by Intro Step 4 (profile form + ConsentModal).

## LLM Boundary

- LLM allowed only for:
  - trait extraction
  - explanation generation
  - chat suggestion (onboarding counsellor + companion chat)
- LLM not allowed for scoring/ranking/state transitions

## Runtime Stack

- Backend: FastAPI async (`backend/app`)
- Data: PostgreSQL + pgvector, Redis, MinIO (local/dev) or Tencent COS when `COS_SECRET_ID`/`COS_SECRET_KEY` set; presigned via `GET /verify/doc/{doc_id}/url`
- Frontend: React + TypeScript (`frontend/src`)
<<<<<<< Updated upstream
- iOS app: native iOS client (active client target)
- Mini Program: native WeChat + TypeScript (`miniprogram/`, legacy unless explicitly requested)
- Active debug client: iOS real device (network assumptions must follow device constraints)
- AI providers: Doubao only，统一经 `backend/app/ai/` 能力网关按 purpose 路由
=======
- iOS app: native iOS client (active client track)
- Mini Program: native WeChat + TypeScript (`miniprogram/`, active client track in parallel with iOS); ha2 port at `projects/miniprogram/` (ha2 Next `/ha2/api`, see `docs/ha2-miniprogram.md`)
- Active debug: iOS real device + miniprogram (network assumptions must follow each client’s constraints)
- AI providers: Doubao only (Ark for chat/embedding, Speech for ASR/realtime)
>>>>>>> Stashed changes
- Embedding dimension baseline: `2048`
- Embedding 记录包含 model / dim / content hash / schema version；不一致时 plain recall 降级

## Critical Services

- `backend/app/services/user_modeling.py`: onboarding trait extraction + embedding update
- `backend/app/services/match_engine.py`: deterministic scoring + match upsert + received-interests query
- `backend/app/services/decision_engine.py`: heartbeat eligibility and transition rules
- `backend/app/services/llm_service.py`: structured output and generation wrapper
- `backend/app/ai/`: provider-neutral capability gateway；不拥有历史或业务状态
- Current pre-convergence chat services:
  - `backend/app/services/onboard_chat_service.py`: counsellor-paced onboarding chat (current implementation, transitional)
  - `backend/app/services/companion_service.py`: companion chat; archive-directed facet steering while onboarding incomplete, free-form after archive complete (transitional)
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
  - voice realtime 失败只能由用户显式切换到分段语音；fallback 仍复用现有账本

## Demo Defaults

- Quick users in UI: `101~105`
- Seed data script: `backend/scripts/seed_demo.py`
- Demo flow script: `backend/scripts/demo_three_users_flow.py` (5 users)

## Read Order for Agents

1. `docs/agent-error-prevention.md`
2. `docs/system-context-l1.md` (this file)
3. `docs/system-context-l2.md`
4. task-specific code
5. Mini program AI Tab: also `docs/miniprogram-ai-tab.md` when touching `miniprogram/`
