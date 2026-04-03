# Harmonix TODO

Canonical list of all open work items. Grouped by priority tier. Update this file whenever a TODO is added, resolved, or reprioritised.

Agent read order (per AGENTS.md): `agent-error-prevention.md` → `system-context-l1.md` → `system-context-l2.md` → this file.

---

## P0 — Blocking (must be done before production)

### P0-01 · Replace MinIO with Aliyun OSS
- Files: `backend/app/services/verification_service.py`, `backend/app/config.py`, `docker-compose.yml`
- Add `GET /verify/doc/{doc_id}/url` presigned URL endpoint (WeChat cannot access localhost MinIO)

### P0-02 · Nginx + HTTPS
- Files: `docker-compose.yml`, new `nginx/nginx.conf`, `backend/app/config.py`
- WeChat requires HTTPS. TLS termination at 443, proxy to `backend:8000`.
- SSE paths need `proxy_read_timeout 120s` and `proxy_buffering off`.

### P0-03 · Production `.env`
- File: `.env`
- Fill: `APP_ENV`, `WECHAT_APP_ID`, `WECHAT_APP_SECRET`, `JWT_SECRET`, `OSS_*`, `CORS_ORIGINS`, `LLM_*`, `LLM_EMBEDDING_*`

### P0-04 · Mini program multi-env API base URL
- Files: new `miniprogram/config.ts`, `miniprogram/api/client.ts:10`
- Replace hardcoded `localhost` with 3-env config (`develop` / `trial` / `release`)

### P0-05 · Gate dev user-switcher behind IS_DEV flag
- Files: `miniprogram/pages/discover/discover.ts`, `discover.wxml`, `miniprogram/store/store.ts`
- Remove `customUserInput` from `StoreData`; hide switcher panel in non-dev builds

### P0-06 · Fix `waitForLogin` call chain
- File: `miniprogram/api/client.ts`
- Add request queue so API calls made before login completes don't silently 401

### P0-07 · WeChat server domain whitelist (manual)
- WeChat admin console: whitelist `request`, `uploadFile`, `downloadFile` domains before trial/release

### P0-08 · Security: ownership check on verification status endpoint
- File: `backend/app/api/verification.py:90`
- `GET /verify/status/{user_id}` has no ownership check — any user can read another's verification status
- Fix: `if user_id != current_user_id: raise HTTPException(403)`

---

## P1 — Functional completeness

### P1-01 · Sync `harmonix_intro_seen` to backend `onboarding_stage`
- File: `frontend/src/pages/Intro.tsx` (~line 6), inline TODO comment
- `localStorage` is ephemeral in WeChat Mini Program after storage clears
- Fix: call `PATCH /user/profile` (or equivalent) to set `onboarding_stage="intro_seen"` on Intro completion
- **Atomic unit**: this is the fifth piece of the Intro gate — see `agent-error-prevention.md` §12. Must update `Intro.tsx`, `App.tsx`, mini program port, and `agent-error-prevention.md` §12 together.

### P1-02 · Persist consent choices to backend profile
- File: `frontend/src/pages/Intro.tsx`, `handleConsentConfirm`
- `ConsentChoices.photo` and `ConsentChoices.avatar` are captured from `ConsentModal` but immediately discarded (`void _choices`)
- Fix: `PATCH /user/profile` with photo/avatar consent flags after modal confirm

### P1-03 · Implement request-verification feature
- File: `frontend/src/pages/ReceivedInterests.tsx:162`
- "Request verification" button shows `alert()` stub; neither frontend call nor backend endpoint exists
- Fix: create `POST /match/{match_id}/request-verification` backend endpoint + wire up frontend call

### P1-04 · Onboarding-review tag edits not persisted to backend
- File: `miniprogram/pages/onboarding-review/onboarding-review.ts`
- Edited/deleted trait tags are local state only — never written back to backend on confirm
- Fix: call `patchUser(traits)` on confirm

### P1-05 · Rate limiting on LLM endpoints
- Files: `backend/app/main.py`, `backend/app/api/user.py`, `backend/app/api/chat.py`, `backend/app/api/decision.py`, `miniprogram/api/client.ts`
- Add SlowAPI rate limits: `10/day` onboarding, `60/hour` chat
- Add 429-friendly error copy in mini program

### P1-06 · WeChat phone number binding
- Files: `backend/app/db/schema.sql`, `backend/app/api/auth.py`, `backend/app/services/auth_service.py`, mini program welcome pages, `miniprogram/api/auth.ts`
- `POST /auth/wx_phone` backend route + `bind_phone()` service + mini program `getPhoneNumber` button

### P1-07 · Replace single-worker uvicorn with gunicorn in production Dockerfile
- File: `backend/Dockerfile:19`, `backend/requirements.txt`
- Replace `CMD uvicorn ...` with gunicorn 4-worker command for production concurrency

---

## P2 — Experience polish

### P2-01 · `_sample_topics()` personalisation upgrade
- File: `backend/app/api/ai.py`, `_sample_topics()` (~line 225)
- Currently returns random static samples. Preserved upgrade path (params already in signature):
  1. Filter topics by user `onboarding_stage`
  2. Score each topic against `user_traits` for relevance
  3. Down-rank topics in `click_history` (last 7 days)
  4. Optionally call LLM to rewrite topic text to match user's language style
- Prerequisite: user_traits must be populated (onboarding complete)

### P2-02 · Show real `photo_url` in match-card and profile
- Files: `miniprogram/components/match-card/match-card.wxml/.ts`, `miniprogram/pages/profile/profile.wxml`
- Currently shows letter-avatar placeholder; should use OSS `photo_url` when available, degrade gracefully if absent
- Depends on P0-01 (OSS)

### P2-03 · Push notifications (WeChat subscription messages)
- Files: `miniprogram/pages/decision/decision.ts`, new `backend/app/services/wechat_notify.py`, `backend/app/services/decision_engine.py`
- Notify user when heartbeat match succeeds ("心动配对成功通知")

### P2-04 · Match count badge on tab bar
- File: `miniprogram/pages/matches/matches.ts`
- Call `this.getTabBar()?.setData({ matchCount })` on `onShow` to update the unread badge

### P2-05 · Video upload support
- Files: `miniprogram/pages/verify/verify.ts`, `backend/app/api/verification.py`
- Mini program: add `mediaType: ['video']` to upload; backend: validate MIME types (`video/mp4`, `video/mov`)

### P2-06 · Token auto-refresh on 401
- File: `miniprogram/api/client.ts`
- On 401, silently call `wx.login()` to re-acquire token, transparent to user

### P2-07 · Alembic database migration tooling
- Files: `backend/requirements.txt`, backend root
- Convert existing `schema.sql` to a first Alembic migration; enables safe incremental schema changes

---

## Resolved

_Move items here when done, with a short note._

| Item | Resolved in |
|------|-------------|
| P2 Discover layout (婚恋进度卡 / 今日一题 / AI陪伴入口 / 情绪疏导卡) | Superseded by P3 companion overlay redesign |
| Welcome page | Deleted in P3; `/welcome` redirects to `/intro` |
| **Mini program: 4-step Intro page** | Ported in P3 — `miniprogram/pages/intro/` full rewrite (4 steps, profile form, consent modal, no skip button) |
| **Mini program: IntroGate** | Ported in P3 — `discover.ts` `_checkOnboardingGate()` checks `wx.getStorageSync("harmonix_intro_seen")` |
| **Mini program: New Discover page** | Ported in P3 — hero + topic cards + fullscreen companion chat overlay + history panel |
| **Mini program: Companion API** | Ported in P3 — `miniprogram/api/companion.ts`: `streamCompanionChat`, `listCompanionSessions`, `getCompanionSession` via chunked SSE |
