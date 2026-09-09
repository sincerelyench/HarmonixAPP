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
5. 提升计划：吸顶默认「展开介绍」；展开后一行摘要，点「详情」浮层可见计划导读（为何选 / 怎么执行 / 完成后好处）与计划内容；点「收起介绍」后对话区应占满剩余屏幕。再点「确认计划」进入今日任务

**Miniprogram (`miniprogram/`)**

先在微信开发者工具打开 `miniprogram/`（ha2 则打开 `projects/`）并编译**当前功能分支**；正式版/体验版不会自动同步 GitHub。

1. Login + tab shell (专属AI | 合拍 | 心动 | 我的)
2. Onboard-chat / companion SSE readable Chinese (no mojibake)
3. 合拍 / 收到的心动 use correct endpoints
4. Voice overlay: 「我说完了」 keeps session open
5. 提升计划：默认只有「展开介绍」一行；点开后才有摘要/详情；点「收起介绍」后对话区应明显变高。浮层内仍可见计划导读后再确认

## Related

- `AGENTS.md` § Fast Verification Checklist
- `docs/onboarding-demo.md` — demo personas & live demo ops
- `make backend-smoke` → `backend/scripts/smoke_e2e.py` (needs running backend)
