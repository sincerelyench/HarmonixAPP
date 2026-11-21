# Harmonix Verification Guide

Fast regression / smoke gate so every change can confirm core product flows still work.

## When to run

| Situation | Command |
|-----------|---------|
| Before claiming “验证通过” / after backend or shared-API changes | `make verify` |
| Same, explicit script | `bash scripts/verify_smoke.sh` |
| Full backend unit suite | `make backend-test` |
| Live stack e2e (running API + real AI) | `make backend-smoke` |

**Agent habit:** run `make verify` before stating that onboarding / matches / confirm / heartbeat still work.

## Prerequisites

- Repo-root Python venv: `make backend-install` (creates `.venv`)
- **Not required** for the default smoke path: Docker Postgres/Redis, Doubao keys, WeChat credentials, COS secrets

Smoke tests import the FastAPI app with mocked DB/Redis/LLM. They do not hit production.

## What smoke covers

Pytest marker: `@pytest.mark.smoke`

- Health
- Demo JWT issue/decode + `POST /auth/wx_login` contract (dev code path mocked)
- Onboard session contract + onboard **explicit** `503 USER_ONBOARD_AI_UNAVAILABLE` (no fake traits)
- Matches list ranked + `score_breakdown`
- Confirm interest: `pending → mutual` (service)
- Heartbeat: `mutual → heartbeat` (service)
- Deterministic scoring boundary (weights / stable scores; LLM not involved)
- Verification ownership `403` + cheap COS-config helper
- Voice: `listening_record` open/detail + bootstrap `PROVIDER_NOT_CONFIGURED`
- Demo quick users `101~105` present in `frontend/src/App.tsx` + `seed_demo.py`

## What smoke does NOT cover

- Live Doubao extraction / realtime voice / ASR quality
- WeChat domain whitelist / real `wx.login` / phone bind
- COS ops on CVM / WeChat `downloadFile` domains
- Full iOS UI (Simulator/device) — see `docs/ios-revamp-regression-checklist.md`
- Full miniprogram UI in WeChat DevTools
- nginx / production deploy / HTTPS certs
- ha2 Next.js package (`projects/`) unless separately tested

## Dual-track client appendix (manual, short)

Shared backend smoke is the default gate. After client-facing changes, spot-check:

**iOS (real device preferred)**

1. Demo switch 101~105 still logs in
2. Onboarding extract: success **or** clear AI-unavailable / retry UI (no silent fake traits)
3. 合拍 list shows ranked cards; confirm both sides → mutual banner
4. Heartbeat both sides → 心动 tab
5. 提升计划：确认前可见计划导读（为何选 / 怎么执行 / 完成后好处）与计划内容，再点「确认计划」进入今日任务；导读可收起后仍可展开

**Miniprogram (`miniprogram/`)**

1. Login + tab shell (专属AI | 合拍 | 心动 | 我的)
2. Onboard-chat / companion SSE readable Chinese (no mojibake)
3. 合拍 / 收到的心动 use correct endpoints
4. Voice overlay: 「我说完了」 keeps session open
5. 提升计划：确认前可见计划导读（为何选 / 怎么执行 / 完成后好处）后再确认；确认后导读与今日任务仍可恢复

**Android (`android/`)**

Logic checks (no device): `cd android && ./gradlew :core:test`

Manual, when an emulator or phone is available:

1. Intro then demo `101~105`; bottom bar is 专属AI | 合拍 | 心动 | 我的
2. 虚拟理想对象 page stays one description plus chat; portrait missing shows an error, no template persona
3. Mic starts only after the mic button; 倾听 uses 「我说完了」
4. 合拍 candidate / expressed / received stay on their own lists; heartbeat keeps one partner

## Related

- `AGENTS.md` § Fast Verification Checklist
- `docs/onboarding-demo.md` — demo personas & live demo ops
- `make backend-smoke` → `backend/scripts/smoke_e2e.py` (needs running backend)
