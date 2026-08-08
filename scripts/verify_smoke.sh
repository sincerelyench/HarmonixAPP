#!/usr/bin/env bash
# Fast critical-path smoke gate for Harmonix (shared backend).
# Exit non-zero on failure. No live Doubao / WeChat / COS required.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "==> Harmonix smoke verification"
echo "    cwd: $ROOT"
echo "    prerequisites: Python 3.12 venv at .venv (make backend-install)"
echo "    note: no Docker/Postgres/Redis/Doubao needed for -m smoke"
echo

if [[ ! -x "$ROOT/.venv/bin/pytest" ]]; then
  echo "ERROR: .venv/bin/pytest not found. Run: make backend-install" >&2
  exit 1
fi

export PYTHONPATH=backend

echo "==> pytest -m smoke"
"$ROOT/.venv/bin/pytest" backend/tests \
  -m smoke \
  -q \
  --tb=short \
  -p no:cacheprovider

echo
echo "OK: smoke passed. Core backend flows look healthy."
echo "    Full suite: make backend-test"
echo "    Live API e2e (needs running stack + AI): make backend-smoke"
echo "    Docs: docs/verification.md"
