---
name: harmonix-ha2-deploy
description: Controlled deploy, smoke verification, rollback, and test-data cleanup loop for the ha2 Next preview (systemd harmonix-ha2-next, /ha2-next)
license: MIT
compatibility: opencode
metadata:
  project: harmonix
  layer: ha2-next
---

# ha2 Next Deploy & Verify Loop

Target (known preview environment):

- Server: `root@8.216.32.52`
- App dir: `/opt/harmonix-ha2-next`
- Service: `harmonix-ha2-next` (systemd), binds `127.0.0.1:15001`
- Public URL: `https://harmonix.8.216.32.52.sslip.io/ha2-next`
- basePath: `/ha2-next`

## 1. Preconditions (stop if any fails)

- User explicitly asked to deploy to this shared environment.
- Local `projects/scripts/verify.sh` passed.
- Production-like build passed locally or on the server:
  `NEXT_PUBLIC_BASE_PATH=/ha2-next COZE_PROJECT_ENV=PROD pnpm exec next build`
  and tsup server bundle passed.
- `git status`/branch/commit recorded; unrelated dirty files are not swept in.
- SSH uses a key, not a password pasted into chat. Never echo tokens, cookies,
  OAuth secrets, or `.env` contents.
- Server service env stays sane; check `systemctl cat harmonix-ha2-next`:
  host DB/Redis must be `127.0.0.1`, not Docker DNS (`postgres` / `redis`).

## 2. Autonomous execution loop

1. **Freeze scope** — record commit, changed paths, and the user-visible behavior
   to verify. Do not deploy if build output was not produced from this tree.
2. **Sync carefully** — update only app files under `/opt/harmonix-ha2-next`
   (source/config), preserving server `.env`, `node_modules`, and systemd
   overrides. Do not overwrite backup paths.
3. **Backup previous runtime** — create a timestamped backup of `.next` / `dist`
   (or app tar) before replacing them:
   `BACKUP=/opt/harmonix-ha2-next-backup-$(date +%Y%m%d%H%M%S).tar.gz`
4. **Build before restart** — on the server:
   ```bash
   cd /opt/harmonix-ha2-next
   NEXT_PUBLIC_BASE_PATH=/ha2-next COZE_PROJECT_ENV=PROD pnpm next build
   pnpm tsup src/server.ts --format cjs --platform node --target node20 \
     --outDir dist --no-splitting --no-minify
   ```
   Do not restart while `.next` is incomplete.
5. **Restart and confirm service**:
   ```bash
   systemctl restart harmonix-ha2-next
   systemctl is-active --quiet harmonix-ha2-next
   systemctl status harmonix-ha2-next --no-pager
   ```
6. **Read-only deployed smoke**:
   ```bash
   bash projects/scripts/verify-deploy.sh \
     https://harmonix.8.216.32.52.sslip.io/ha2-next
   ```
   This checks `/`, `/onboarding`, `/ai`, `/register`, `/login`, and
   `/api/auth/session`; it does not call `/api/auth/guest` or create data.
7. **Log check** — inspect recent journal lines for crash/hydration/ENOENT/DB
   errors; do not dump secrets.
8. **Targeted flow verification** — when the change needs a real guest/account
   flow, do it in a controlled test session, capture evidence (status, API
   response, screenshot/recording if available), and clean only the test rows
   created by this run with an explicit SQL predicate and row-count output.
   Never run broad deletes (`DELETE FROM ha2_users` without an exact id/email
   filter and approval).

## 3. Failure handling / rollback

- Build fails → do not restart; fix locally, rerun verification, rebuild.
- Restart fails / service inactive → inspect journal, fix env/config or roll
  back to the timestamped backup from step 3, restart, and run smoke again.
- Smoke returns non-200/500 → stop the line; roll back or hotfix, rerun
  `verify-deploy.sh` and the changed-flow check.
- DB/LLM/voice path fails externally → report explicit provider error; do not
  fake success or add a silent demo fallback.

## 4. Evidence to report

- commit + branch
- local `pnpm verify` result
- server build + tsup result
- `systemctl is-active` result
- `verify-deploy.sh` output
- changed-flow evidence and test-data cleanup row count (if any)

Never claim a deployed change works based only on `build` success or an HTTP
200 from the root page.
