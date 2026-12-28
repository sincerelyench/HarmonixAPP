# Harmonix Verification Guide

Fast regression / smoke gate so every change can confirm core product flows still work.

## When to run

| Situation | Command |
|-----------|---------|
| Before claiming “验证通过” / after backend or shared-API changes | `make verify` |
| Same, explicit script | `bash scripts/verify_smoke.sh` |
| Full backend unit suite | `make backend-test` |
| Live stack e2e (running API + real AI) | `make backend-smoke` |
| ha2 Next (`projects/`) local gate before claiming verified | `bash projects/scripts/verify.sh` |
| ha2 Next read-only deployed HTTP smoke | `bash projects/scripts/verify-deploy.sh [BASE_URL]` |

**Agent habit:** run `make verify` before stating that onboarding / matches / confirm / heartbeat still work; run `bash projects/scripts/verify.sh` before claiming a `projects/` change is verified.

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
- Demo quick users `101~105` **absent** from `frontend/src/App.tsx`; `seed_demo.py` is purge-only

## What smoke does NOT cover

- Live Doubao extraction / realtime voice / ASR quality
- WeChat domain whitelist / real `wx.login` / phone bind
- COS ops on CVM / WeChat `downloadFile` domains
- Full iOS UI (Simulator/device) — see `docs/ios-revamp-regression-checklist.md`
- Full miniprogram UI in WeChat DevTools
- nginx / production deploy / HTTPS certs
- ha2 Next.js package (`projects/`) through `make verify`; use `bash projects/scripts/verify.sh` (tests + `ts-check`, CI `ha2-next` also runs production `next build` + `tsup`) and read-only `bash projects/scripts/verify-deploy.sh` after deploy
- Real browser/device visual + interaction acceptance for ha2 web/miniprogram; always verify the changed user flow manually or with browser evidence

## Dual-track client appendix (manual, short)

Shared backend smoke is the default gate. After client-facing changes, spot-check:

**iOS (real device preferred)**

1. Login uses stable openid / real WeChat (no 101~105 switcher)
2. Onboarding extract: success **or** clear AI-unavailable / retry UI (no silent fake traits)
3. 合拍 list shows ranked cards; confirm both sides → mutual banner
4. Heartbeat both sides → 心动 tab
5. 提升计划：AI Tab 一开始没有这个 chip。建档或陪伴里说「我不太会表达，想改进」后出现；「距离太远」这类婉拒不出现，「总是打断」这类才出现。出现后导读围着那句原话。确认前可见计划导读（为何选 / 怎么执行 / 完成后好处）与计划内容，再点「确认计划」进入今日任务；导读可收起后仍可展开

**Miniprogram (`miniprogram/`)**

1. Login + ha2 web bot-list home (no bottom tabs; avatar→档案建设; 固定四人合拍/心动/完善档案/陪伴不可删；预设理想对象/婚恋优先级/婚恋故事可删；+ 描述需求可新建自定义助手；其余可删可恢复). iOS/mini still tab shell (专属AI | 合拍 | 心动 | 我的)
2. Onboard-chat / companion SSE readable Chinese (no mojibake)
3. 合拍 / 收到的心动 use correct endpoints
4. Voice overlay: 「我说完了」 keeps session open
5. 提升计划：默认没有 chip；用户说到自己的缺点或想提升的点，或婉拒理由可练习时才出现。确认前可见计划导读（为何选 / 怎么执行 / 完成后好处）后再确认；确认后导读与今日任务仍可恢复

## Related

- `AGENTS.md` § Fast Verification Checklist
- `docs/onboarding-demo.md` — onboarding ops (no seeded personas)
- `docs/purge-demo-users.md` — purge leftover 101–115 / ha2 demo rows
- `make backend-smoke` → `backend/scripts/smoke_e2e.py` (needs running backend)
