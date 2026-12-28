---
name: harmonix-error-to-check
description: Convert a repeated agent mistake or user correction into the strongest durable guard — architecture, type/lint/test, CI, then skill/doc — and verify the guard actually catches it
license: MIT
compatibility: opencode
metadata:
  project: harmonix
  layer: workflow
---

# Error → Durable Check

Trigger when the user corrects behavior, a bug repeats, or a new failure mode is
observed. The goal is not to patch the symptom once; it is to make the same
mistake expensive or impossible next time.

## Enforcement hierarchy (prefer the leftmost viable option)

1. **Architecture or data structure** — make the wrong state unrepresentable or
   make the right path the shortest path.
2. **Type / lint / test / CI** — deterministic check catches it before merge.
3. **Skill or repository rule** — the agent loads the procedure at task start.
4. **Human review** — last resort, used only for judgment/taste.

## Loop

1. **Record the incident** in `docs/agent-error-prevention.md`:
   - Symptom (what the user saw)
   - Root cause (stacked causes if applicable)
   - Prevention (concrete rules/commands/anchors)
   - Enforcement level actually chosen
2. **Choose the guard**:
   - Behavior/contract → add a unit test under `projects/tests/` or `backend/tests/`.
   - Build/config/invariant → add a small static guard to
     `projects/tests/agent-guardrails.test.ts` (read the file and assert stable
     identifiers, not comments or incidental whitespace).
   - Cross-cutting command → add/extend `projects/scripts/verify.sh` or CI job.
   - Workflow knowledge → update the relevant `docs/` and `.opencode/skills/`.
3. **Prove the guard works**:
   - If practical, reproduce the old failure first (test fails / script exits non-zero),
     then apply the minimal fix and show it passes.
   - Run the full relevant gate:
     - ha2: `bash projects/scripts/verify.sh`
     - backend/shared: `make verify`
   - Run the production build when config/build behavior is involved.
4. **Update the Feature Map** in `harmonix-ha2-verify` and `docs/verification.md`
   when a user-visible flow or command changes.
5. **Report evidence** — failing/passing test names, commands, exit status,
   and remaining manual-only validation.

## Guard design rules

- Test behavior or configuration with stable exported values/paths where
  possible; static text checks are acceptable only for wiring that cannot be
  imported in Node (e.g. Next config, miniprogram JSON, client component route).
- No brittle assertions on comments, line numbers, or long prose.
- No secrets, tokens, real emails, or production data in tests.
- Do not encode a fake/demo fallback to make a test pass.
- Keep deterministic boundaries: LLM may extract/explain/suggest; it must not
  score, rank, or transition `pending → mutual → heartbeat → closed`.

## Suggested mistake-entry template

```md
### N) Mistake: <short symptom>

- Symptom:
- Root cause:
- Prevention:
  - <architectural/type/test/CI guard>
  - <operational rule if still needed>
```
