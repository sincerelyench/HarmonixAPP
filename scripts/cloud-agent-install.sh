#!/usr/bin/env bash
# Idempotent repository bootstrap for Cursor Cloud Agents.
# Safe to run repeatedly. Does not start long-lived processes.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

python3 -m venv .venv
# shellcheck disable=SC1091
source .venv/bin/activate
python -m pip install --disable-pip-version-check --upgrade pip
python -m pip install --disable-pip-version-check -r backend/requirements.txt

npm --prefix frontend ci

if [[ -f projects/pnpm-lock.yaml ]]; then
  pnpm --dir projects install --frozen-lockfile
fi

if [[ ! -f .env ]]; then
  python3 - <<'PY'
from pathlib import Path

text = Path(".env.example").read_text()
replacements = {
    "JWT_SECRET": "dev-cloud-agent-jwt-secret",
    "ADMIN_REVIEW_KEY": "dev-cloud-agent-admin-key",
}
lines: list[str] = []
for line in text.splitlines():
    if not line or line.startswith("#") or "=" not in line:
        lines.append(line)
        continue
    key, value = line.split("=", 1)
    if key in replacements:
        lines.append(f"{key}={replacements[key]}")
        continue
    if value.startswith("<") and value.endswith(">"):
        lines.append(f"{key}=")
        continue
    lines.append(line)
Path(".env").write_text("\n".join(lines) + "\n")
print("Wrote .env from .env.example with empty provider secrets.")
PY
fi
