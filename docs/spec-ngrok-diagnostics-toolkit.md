# Spec: Ngrok Diagnostics Toolkit (Agent-Usable)

## Objective
Provide a repo-local toolkit that the coding agent can run to capture and correlate intermittent ngrok hostname failures (for example: "A server with the specified hostname could not be found").

Success means the agent can: (1) collect probe evidence, (2) collect local tunnel state evidence, and (3) generate a time-aligned incident report with likely root-cause labels.

## Tech Stack
- Python 3.12+
- Standard library only for diagnostics scripts (no new dependency)
- Existing pytest stack for tests

## Commands
- Run probe collection:
  - `PYTHONPATH=backend .venv/bin/python backend/scripts/ngrok_diag.py probe --url https://example.ngrok.app --output /tmp/ngrok-probe.jsonl --interval 5`
- Run local ngrok state collection:
  - `PYTHONPATH=backend .venv/bin/python backend/scripts/ngrok_diag.py agent-state --output /tmp/ngrok-state.jsonl --interval 5`
- Generate timeline report:
  - `PYTHONPATH=backend .venv/bin/python backend/scripts/ngrok_diag.py timeline --probe-log /tmp/ngrok-probe.jsonl --state-log /tmp/ngrok-state.jsonl --ngrok-log /tmp/ngrok-debug.log --window-seconds 10`
- Run tests:
  - `PYTHONPATH=backend .venv/bin/pytest backend/tests/test_ngrok_diagnostics.py`

## Project Structure
- `backend/scripts/ngrok_diag.py` -> CLI entrypoint for probe / agent-state / timeline subcommands
- `backend/app/utils/ngrok_diagnostics.py` -> pure parsing/correlation logic reusable in tests
- `backend/tests/test_ngrok_diagnostics.py` -> regression tests for incident classification
- `docs/ngrok-diagnostics.md` -> operator/agent runbook

## Code Style
Keep logic deterministic and explicit, with small typed helpers.

```python
def classify_incident(status_code: int | None, state_tunnel_count: int | None) -> str:
    if status_code is None or status_code >= 400:
        if state_tunnel_count == 0:
            return "agent_offline_or_unbound"
        return "edge_mapping_or_competition"
    return "ok"
```

## Testing Strategy
- Unit tests validate:
  - failed probe + zero tunnels => `agent_offline_or_unbound`
  - failed probe + non-zero tunnels + rebind signal => `possible_hostname_competition_or_rebind`
  - malformed JSON lines are ignored (no crash)
- Tests are pure and do not require real ngrok process.

## Boundaries
- Always:
  - Keep diagnostics read-only (no service mutation)
  - Keep output timestamped in UTC
  - Keep scripts callable by agent with one command
- Ask first:
  - Installing external CLI dependencies
  - Modifying production infra settings
- Never:
  - Embed secrets/tokens in repo
  - Add fake fallbacks that hide real tunnel failures

## Success Criteria
- Agent can run capture commands and produce `.jsonl` logs.
- Agent can run a timeline command and get incident lines with reason labels.
- Tests pass for classification and parser robustness.
- A doc exists with step-by-step usage and interpretation guidance.

## Open Questions
- None for implementation; defaults are safe and configurable by CLI flags.
