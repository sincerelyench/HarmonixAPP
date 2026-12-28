#!/usr/bin/env bash
# Fast deterministic gate for the ha2 Next package.
# Run before claiming a projects/ change is verified.
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [[ ! -x "$ROOT/node_modules/.bin/tsx" ]]; then
  echo "ERROR: projects dependencies are not installed. Run: cd projects && pnpm install" >&2
  exit 1
fi

echo "==> ha2 unit + invariant tests"
pnpm test

echo "==> ha2 TypeScript check"
pnpm ts-check

echo
echo "OK: ha2 Next local verification passed."
echo "    Build gate (optional, required before deploy):"
echo "    NEXT_PUBLIC_BASE_PATH=/ha2-next COZE_PROJECT_ENV=PROD pnpm exec next build"
