# Harmonix TODO

Canonical list of open / partial / deferred work. Grouped by priority. Update whenever an item is added, resolved, or reprioritised.

**Active focus (per AGENTS.md):** dual track — native **iOS** + **miniprogram** in parallel, shared **backend**. User requested parallel miniprogram (小程序同步进行); do **not** treat `miniprogram/` as deferred/legacy by default.

**Tracks:** Backend (shared) · iOS client · Miniprogram client — both clients matter for shipping.

Agent read order: `agent-error-prevention.md` → `system-context-l1.md` → `system-context-l2.md` → this file.

_Last reconciled with repo: 2026-08-16._

---

## Recently landed (snapshot)

| Item | Notes |
|------|--------|
| Backend smoke gate | `make verify` / `@pytest.mark.smoke` — see `docs/verification.md` |
| Production HTTPS | Live `https://yqchen.blog` (`/ha/`, `/ha/api/v1`) + `docker-compose.prod.yml` |
| Tencent COS wiring (code) | `verification_service` + `GET /verify/doc/{doc_id}/url`; MinIO fallback; ops still open (P0-01) |
| nginx sample + gunicorn | `nginx/nginx.conf`; Dockerfile `gunicorn` + UvicornWorker |
| Rate limits / Intro / verify request | Redis limits; `intro_seen` + consent; `POST /match/{id}/request-verification` (web wired) |
| wx_phone + miniprogram 401 | `POST /auth/wx_phone`; silent `wx.login` retry; Alembic scaffold (schema.sql still canonical) |
| WeChat privacy / 用户协议 | Mini + ha2 legal pages; consent checkbox before email/wx.login; optional `/ha/legal/*.html` |
| Ideal partner photo → virtual chat | `POST/DELETE /ideal-girlfriend/photo` + avatar in iOS/mini/web chat; v1 = URL avatar + prompt（非换脸） |
| 提升计划今日任务 + 进展反馈 | Session resume；确定性 `today_tasks`；每日主动简报；`partial/blocked`；iOS + mini + ha — **需部署 prod backend** |

---

## P0 — Blocking (production / security)

### P0-01 · COS on CVM — **Ops blocker** (code Done)
- Code: COS when `COS_SECRET_ID` + `COS_SECRET_KEY` set; else MinIO; presigned URL endpoint exists
- **Remaining:** fill `COS_*` on CVM; optionally drop minio from prod compose; whitelist COS host in WeChat `downloadFile` domain (with P0-07)

### P0-03 · Production secrets — **Partial**
- `.env.example` has placeholders; `.env` is gitignored (secrets must not land in git)
- **Remaining:** real host secrets — `WECHAT_*`, `JWT_SECRET`, Doubao keys, **COS_***

### P0-07 · WeChat server domain whitelist — **Open** (manual; no code can finish this)
- Admin console: whitelist `request` / `uploadFile` / `downloadFile` for `yqchen.blog` (+ COS CDN host after P0-01)
- Required before miniprogram trial/release alongside iOS

---

## P1 — Functional completeness

All tracked P1 items are **Done** (see Resolved). Remaining client polish is under **Optional / polish** below.

---

## P2 — Experience polish

### P2-02 · Real `photo_url` on match-card / profile — **Partial**
- Engine maps `avatar_url` → `photo_url`; public COS/CDN URLs work once P0-01 ops filled
- **Blocker:** COS credentials on CVM + users uploading avatars (letter-avatar until then)

### P2-03 · WeChat subscription messages — **Open** (miniprogram track)
- No `wechat_notify` service / send path in repo yet
- **Blocker:** template / subscription approval + template IDs; not applicable to iOS as written

### P2-07 · Alembic migration tooling — **Partial**
- Scaffold: `backend/alembic.ini` + `alembic/env.py` + `0001_baseline` no-op
- **Canonical init still:** `schema.sql`
- **Remaining:** incremental revisions; migrate away from schema.sql guards as primary path

---

## Optional / polish

- **Temporary dual-tab IA** — 合拍 + 心动 are separate tabs on all clients (iOS / miniprogram / web / ha2); revert to mutually exclusive rename-flip later if product wants
- **iOS ConsentSheet** — copy-only; no photo/avatar toggles (backend `consent_share_*` exists; web has toggles)
- **Miniprogram `getPhoneNumber`** — `wxBindPhone` API helper exists; no `open-type=getPhoneNumber` button wired yet (needs `WECHAT_*` for prod)
- **Request-verification UI** — backend + web Done; miniprogram / iOS entry still missing

---

## Resolved

| Item | Resolved / noted |
|------|------------------|
| P0-01 COS wiring (code) | ✅ 2026-08-06 — ops still open above |
| P0-02 Nginx + HTTPS | ✅ live `https://yqchen.blog`; `nginx/nginx.conf` in repo |
| P0-04 Mini program multi-env API base | ✅ `config.ts` → `yqchen.blog` + storage override |
| P0-05 Dev user-switcher / IS_DEV gate | ✅ |
| P0-06 `waitForLogin` request queue | ✅ |
| P0-08 Verify status ownership | ✅ 403 unless self |
| P1-01 Intro → `onboarding_stage` | ✅ |
| P1-02 Consent persist (API + web; mini defaults) | ✅ — iOS toggles → Optional |
| P1-03 request-verification (API + web) | ✅ — mini/iOS UI → Optional |
| P1-04 OnboardingReview persist | ✅ via `relationship-profile` |
| P1-05 Rate limiting | ✅ |
| P1-06 wx_phone API | ✅ — getPhoneNumber button → Optional |
| P1-07 gunicorn Dockerfile | ✅ |
| P2-01 topic personalisation | ✅ rule-based; no LLM ranking |
| P2-04 Tab match-count badge | ✅ |
| P2-05 Video MIME upload | ✅ |
| P2-06 Token auto-refresh on 401 | ✅ iOS + miniprogram |
| Prod compose / CORS / HTTPS clients | ✅ |
| Improvement coach API | ✅ |
| Improvement 今日任务 + 进展反馈 | ✅ 2026-08-16 — needs prod backend deploy |
| P2 Discover layout → P3 AI Tab | Superseded |
| Welcome page | Deleted; `/welcome` → `/intro` |
| Mini program Intro / Discover / Companion SSE | Ported (active dual-track) |
| WeChat privacy docs + consent gate | ✅ 2026-08-13 — legal pages + checkbox before PII/email; `harmonix_privacy_accepted` |
