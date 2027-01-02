# AGENTS.md

This file defines mandatory operating rules for coding agents in this repository.

## ⚠️ CURRENT FOCUS: iOS + Miniprogram (parallel)

**Active clients = native iOS + WeChat miniprogram, in parallel. Shared backend. Do not ignore `miniprogram/` by default.**

- Default work spans both client tracks plus supporting backend/docs
- Scope to the track(s) named in the task; if unclear whether iOS, miniprogram, or both — ask once, then proceed
- User intent (explicit): 小程序同步进行 — dual-track, not deferred/legacy miniprogram

## 0) Mandatory Read Order

Before any code change, read in this exact order:

1. `docs/agent-error-prevention.md`
2. `docs/system-context-l1.md`
3. `docs/system-context-l2.md`
4. `docs/onboarding-demo.md` (when task involves onboarding/demo)

If instructions conflict, update docs first or explicitly document the exception in your final response.

## 1) Product and Architecture Guardrails

- Keep deterministic boundary intact:
  - LLM can do trait extraction, explanation, and chat suggestion.
  - LLM must not do match scoring/ranking/state transitions.
- Preserve core flow semantics:
  - `pending -> mutual -> heartbeat -> closed`
- Do not silently add fake/demo fallbacks for critical product behavior.

## 2) No seeded demo personas (HX-19)

- Do **not** reintroduce quick-switch users `101~105`, ha2 `111@111`, or fake match fixtures.
- `backend/scripts/seed_demo.py` only **purges** leftover 101–115 rows (see `docs/purge-demo-users.md`).
- Onboarding / verification docs must not claim demo personas still exist.

## 3) Change Hygiene

- Prefer small, focused edits.
- Keep API error semantics explicit and UI-friendly.
- When behavior changes, update docs under `docs/` in the same task.
- Never claim verification you did not run.

## 4) Fast Verification Checklist

**Run before claiming verification:** `make verify` (or `bash scripts/verify_smoke.sh`)

Covers shared-backend smoke (`@pytest.mark.smoke`): auth/JWT, onboard session + explicit AI unavailable, ranked matches, `pending → mutual → heartbeat`, scoring boundary, verify ownership, listening_record voice contract, and asserts demo quick users are gone. Details: `docs/verification.md`.

**ha2 Next (`projects/`) changes:** run `bash projects/scripts/verify.sh` (all `projects/tests/*.test.ts` + `ts-check`); before deploy also run production `next build` + `tsup`; after deploy run read-only `bash projects/scripts/verify-deploy.sh` (never creates data). CI runs the `ha2-next` job. Workflow details: `.opencode/skills/harmonix-ha2-verify/SKILL.md`, `.opencode/skills/harmonix-ha2-deploy/SKILL.md`, `.opencode/skills/harmonix-error-to-check/SKILL.md`, and `docs/agent-autonomy-workflow.md`.

Manual checklist (still required for product claims):

- onboarding endpoint works (or returns explicit AI unavailable error)
- matches endpoint returns ranked data
- confirm + heartbeat transitions still work
- quick user switch and demo docs are consistent
- dual-track spot-check when touching clients (iOS + miniprogram appendix in `docs/verification.md`)

## Cursor Cloud specific instructions

Cloud Agents boot with Docker (fuse-overlayfs + iptables-legacy). Dependency install and per-boot services are split:

- `bash scripts/cloud-agent-install.sh` — idempotent: root `.venv` + `backend/requirements.txt`, `npm ci` in `frontend/`, `pnpm install --frozen-lockfile` in `projects/`, and a local `.env` copied from `.env.example` with provider secrets left empty. Re-run is safe. Does not start servers.
- `bash scripts/cloud-agent-start.sh` — every boot: `sudo service docker start`, `docker compose up -d postgres redis` (MinIO best-effort), wait until Postgres is healthy, then `python backend/scripts/seed_demo.py` (users `101~115`). Docker Hub currently denies `minio/minio:latest`; startup continues without it, so verification uploads are unavailable until that image is reachable.
- Foreground servers: `bash scripts/cloud-agent-backend.sh` (uvicorn `:8000`) and `bash scripts/cloud-agent-frontend.sh` (Vite `:5173`, `VITE_API_BASE_URL=http://127.0.0.1:8000/ha/api/v1`). Vite’s default proxy targets production; the frontend script overrides that so the web client hits the local API. Open `http://localhost:5173/ha/` — `CORS_ORIGINS` allows `localhost:5173`, not `127.0.0.1:5173`.
- API prefix is `/ha/api/v1`. Health is `GET /healthz` (no prefix). Demo login with empty WeChat credentials: `POST /ha/api/v1/auth/wx_login` body `{"code":"101"}`.
- `make verify` does not need Docker or Doubao. Live onboarding extraction and voice need Doubao secrets; without them the API returns an explicit AI-unavailable error.
- iOS needs Xcode and is not built in this Linux VM. WeChat DevTools is not available; mini program sources stay in `miniprogram/` and `projects/miniprogram/`. ha2 web: `pnpm --dir projects dev` (port 5000, same Postgres/Redis).
