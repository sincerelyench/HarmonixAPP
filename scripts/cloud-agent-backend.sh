#!/usr/bin/env bash
# Foreground FastAPI dev server for Cloud Agent terminals.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [[ ! -x .venv/bin/uvicorn ]]; then
  echo "Missing .venv. Run scripts/cloud-agent-install.sh first." >&2
  exit 1
fi

exec .venv/bin/uvicorn app.main:app \
  --reload \
  --app-dir backend \
  --host 0.0.0.0 \
  --port 8000
