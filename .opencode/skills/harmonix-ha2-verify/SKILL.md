---
name: harmonix-ha2-verify
description: Deterministic verification loop for the ha2 Next package (projects/) — required context, feature map, local gate, build gate, evidence format, and repair/re-verify loop
license: MIT
compatibility: opencode
metadata:
  project: harmonix
  layer: ha2-next
---

# ha2 Next Verification Loop

Use before claiming any `projects/` change is verified. The agent must run the
checks itself and report real command results. Never infer success from reading
code or from a previous run.

## 1. Load context first (mandatory order)

1. `docs/agent-error-prevention.md`
2. `docs/system-context-l1.md`
3. `docs/system-context-l2.md`
4. `docs/onboarding-demo.md` when onboarding/guest/demo behavior is touched
5. `docs/verification.md` and `AGENTS.md` § Fast Verification Checklist

If the task changes product behavior, update the matching `docs/` file in the
same change. Do not reintroduce removed demo personas (`101–105`, `111@111`).

## 2. Feature Map (materialized memory — keep current)

| User-visible flow | Source anchors | Deterministic check |
| --- | --- | --- |
| Guest onboarding → self-discovery chat | `src/middleware.ts`, `src/app/onboarding/page.tsx`, `src/components/immersive-first-login.tsx` | `tests/immersive-onboarding.test.ts`, `tests/agent-guardrails.test.ts`; route must finish at `/ai?mode=archive` |
| Guest register/login merge → continue same thread | `src/app/login/page.tsx`, `src/app/register/page.tsx`, `src/lib/onboarding-status.ts` | unit tests for `getOnboardingContinueRoute`; guest path uses continuation route |
| Guest registration escape hatch in chat | `src/app/ai/page.tsx` | static guard for「体验模式 · 注册后保存你的记录」and `/register` link |
| Onboarding V1.1 field extraction & guards | `src/lib/profile-fields.ts`, `src/lib/profile-turn.ts` | `tests/profile-fields-v1_1.test.ts` |
| Archive progress contract (`n/24`) | `src/lib/ai-tab.ts` | `ARCHIVE_PROBES.length === 24` guard |
| Web TTS timbre / fallback | `src/lib/tts-speaker.ts`, `src/lib/browser-tts.ts` | jupiter→uranus + gender-opposite unit guard; browser fallback opt-in only |
| Next build / Coze SDK externalization | `next.config.ts` | `serverExternalPackages` guard + production build |
| ha2 mini program startup config | `project.config.json`, `miniprogram/app.json` | valid appid + every `tabBar.list` page exists in `pages` |
| Backend shared critical flows | `backend/` | `make verify` (`scripts/verify_smoke.sh`) when backend/shared APIs change |

## 3. Run the local gate

```bash
cd /data/HarmonixAPP
bash projects/scripts/verify.sh
# equivalent: cd projects && pnpm verify
```

This runs:

- `pnpm test` — all `projects/tests/*.test.ts` (node:test via tsx)
- `pnpm ts-check` — `tsc -p tsconfig.json` (strict)

Before deploy (and for any route/config/dependency change), also run the build
gate with production-like settings:

```bash
cd /data/HarmonixAPP/projects
NEXT_PUBLIC_BASE_PATH=/ha2-next COZE_PROJECT_ENV=PROD pnpm exec next build
pnpm exec tsup src/server.ts --format cjs --platform node --target node20 --outDir dist --no-splitting --no-minify
```

`pnpm lint:build` currently has pre-existing failures in unrelated files
(`onboarding-flow.tsx`, `orbit-meet-scene.tsx`, `supabase-client.ts`). Run
ESLint on the files you changed and report that scope; do not claim full-repo
lint passed.

If backend/shared endpoints changed:

```bash
cd /data/HarmonixAPP
make verify
```

## 4. Evidence format

Report only what was actually run:

- `pnpm test`: pass/fail counts
- `pnpm ts-check`: pass/fail and first error
- `next build` + `tsup`: pass/fail and first error
- `make verify`: pass/fail (when backend touched)
- deployed smoke: command + URL + result (see `harmonix-ha2-deploy`)

Do not say "应该没问题" / "已验证" without command evidence. If a check was not
run, say why (e.g. no credentials, no device, no browser).

## 5. Failure → repair → re-verify loop

1. Read the first real error; do not stack speculative fixes.
2. Classify it:
   - type/build error → fix code/config, rerun `pnpm verify` + build
   - behavior mismatch → add/adjust a unit or guard test first, then fix
   - repeated mistake → follow `harmonix-error-to-check`
   - missing external credential/device → stop and state the required human input
3. Make the smallest fix; keep deterministic boundaries intact (LLM never
   scores/ranks/transitions matches; preserve `pending → mutual → heartbeat → closed`).
4. Rerun the full gate, not only the failing test.
5. If behavior changed, update docs and the Feature Map above.
