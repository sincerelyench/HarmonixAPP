# Spec: Doubao Provider Unification

## Objective
Unify backend AI capabilities under Doubao with clear service boundaries and no legacy provider compatibility paths. Keep iOS API contracts stable while replacing internals.

## Tech Stack
- FastAPI backend (`backend/app`)
- PostgreSQL + pgvector (`Vector` embeddings)
- Doubao Ark for chat and embeddings
- Doubao Speech for file ASR and realtime voice bootstrap

## Commands
- Backend tests: `make backend-test`
- Targeted tests: `PYTHONPATH=backend .venv/bin/pytest backend/tests/test_provider_session_broker.py backend/tests/test_asr_service.py`
- Doubao chain verifier:
  `PYTHONPATH=backend .venv/bin/python backend/scripts/verify_doubao_stack.py --base-url <backend-api-prefix> --token <jwt> --user-id 101 --audio-file <short-audio-file>`

Verifier auth note:
- `--token` must be Harmonix backend JWT (`Authorization: Bearer <jwt>`), not WeChat access token.
- Development shortcut: when `WECHAT_APP_ID` is unset, `POST /api/v1/auth/wx_login` accepts any `code` string as raw openid.
- Demo allowlist: codes `101`–`115` / `demo_*` skip WeChat when `APP_ENV!=production` or `ALLOW_DEMO_LOGIN=true` (even if WECHAT_* is set).
- Verifier preflight now fails fast when local provider env values are empty/placeholders for `DOUBAO_API_KEY`, `DOUBAO_SPEECH_API_KEY`, or `DOUBAO_SPEECH_RESOURCE_ID`.

## Project Structure
- `backend/app/config.py`: runtime configuration
- `backend/app/services/llm_service.py`: chat generation and structured output
- `backend/app/utils/embedding.py`: embedding client
- `backend/app/services/asr_service.py`: file ASR client (new)
- `backend/app/api/ai.py`: speech-to-text endpoint
- `backend/app/services/provider_session_broker.py`: realtime bootstrap

## Code Style
- Keep existing service boundaries and error semantics.
- Keep endpoint request/response shapes unchanged where possible.
- Prefer explicit config names under `DOUBAO_*`.

## Testing Strategy
- Add unit tests for ASR service parsing and failure mapping.
- Update existing provider bootstrap tests for renamed config fields.
- Run targeted backend tests, then full backend tests when feasible.

## Boundaries
- Always: preserve deterministic matching and state transitions.
- Ask first: changing product semantics or endpoint contracts.
- Never: reintroduce non-Doubao provider fallbacks.

## Success Criteria
- Legacy provider config and code paths are removed from runtime services.
- `user_embeddings` dimension is 2048 across model/schema/runtime checks.
- `/api/v1/ai/speech-to-text` uses Doubao Speech HTTP file ASR.
- Realtime voice bootstrap remains functional with renamed `DOUBAO_REALTIME_*` config.

## Embedding Endpoint Note
- Embedding endpoint path is now configurable via `DOUBAO_EMBEDDING_URI`.
- For multimodal embedding model (`doubao-embedding-vision-251215`), use `/embeddings/multimodal`.

## Realtime Dialog Model Note
- Realtime start payload `dialog.extra.model` is now configurable via `DOUBAO_REALTIME_DIALOG_MODEL`.
- Default remains `1.2.1.1`; override with the exact model/version required by your Doubao realtime app.

## Open Questions
- Final production ASR response JSON variants from Doubao need live verification.
