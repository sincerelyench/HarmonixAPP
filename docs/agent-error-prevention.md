# Agent Error Prevention Playbook

Purpose: record recurring mistakes and mandatory prevention steps so future agent runs avoid repeat failures.

## Mandatory pre-read rule

Before any code edit, agent must read in order:

1. `docs/agent-error-prevention.md` (this file)
2. `docs/system-context-l1.md`
3. `docs/system-context-l2.md`

If a task conflicts with these docs, update docs first or document exception in PR/commit notes.

## Known mistakes and prevention

### 1) Mistake: demo fallbacks made behavior look fake

- Symptom: onboarding appeared random or overly generic.
- Root cause: fallback heuristics masked AI failures.
- Prevention:
  - critical onboarding path must use real AI extraction or explicit failure
  - if unavailable, return clear error and retry UX

### 2) Mistake: demo user IDs/messages inconsistent

- Symptom: logs/docs mention wrong quick users (`202/303`) while UI uses others.
- Root cause: stale copy after data changes.
- Prevention:
  - keep one canonical quick-user range in UI/docs/scripts
  - when changing quick users, update `frontend/src/App.tsx`, seed script logs, and docs together

### 3) Mistake: script success assumed without service readiness

- Symptom: demo scripts fail with 5xx due to unavailable dependencies.
- Root cause: missing readiness checks and retries.
- Prevention:
  - verify backend health before scripted flow
  - use bounded retries for transient AI/network errors in demo scripts

### 4) Mistake: docs too long for quick agent context

- Symptom: agents spend tokens rediscovering architecture.
- Root cause: no compressed L1/L2 context docs.
- Prevention:
  - maintain concise L1/L2 docs
  - require read order at task start

### 5) Mistake: Azure endpoint/client mode mismatch causes 404

- Symptom: onboarding fails with `404 Resource not found`, UI shows AI unavailable.
- Root cause: using `/openai/v1` endpoint with Azure client mode, or wrong deployment name.
- Prevention:
  - if endpoint contains `/openai/v1`, use OpenAI-compatible client (`base_url`)
  - if endpoint is Azure legacy resource root, use Azure client (`azure_endpoint` + `api_version`)
  - always set `LLM_RESPONSE_MODEL` to Azure deployment name

## Change protocol for agents

- For onboarding/matching/decision changes:
  - check deterministic boundary is preserved
  - check API error semantics are intentional
  - update docs in `docs/` if behavior changed
- For demo changes:
  - update scripts + UI quick users + demo guide as one unit

## Fast verification list

- backend starts and responds
- onboarding endpoint returns expected status (success or explicit AI unavailable)
- matches endpoint returns ranked candidates
- confirm + heartbeat transitions still work
- docs references are not stale
