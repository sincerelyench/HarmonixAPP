#!/bin/bash
set -Eeuo pipefail

COZE_WORKSPACE_PATH="${COZE_WORKSPACE_PATH:-$(pwd)}"

cd "${COZE_WORKSPACE_PATH}"

export NEXT_PUBLIC_BASE_PATH="${NEXT_PUBLIC_BASE_PATH:-/ha2}"
export COZE_PROJECT_ENV="${COZE_PROJECT_ENV:-PROD}"
echo "NEXT_PUBLIC_BASE_PATH=${NEXT_PUBLIC_BASE_PATH}"
echo "COZE_PROJECT_ENV=${COZE_PROJECT_ENV}"

echo "Installing dependencies..."
pnpm install --prefer-frozen-lockfile --prefer-offline --loglevel debug --reporter=append-only

echo "Building the Next.js project (basePath=${NEXT_PUBLIC_BASE_PATH})..."
# NEXT_PUBLIC_BASE_PATH MUST be set at build time. Runtime-only env leaves
# basePath empty and browsers load /_next from the site-root SPA (broken JS).
pnpm next build

echo "Bundling server with tsup..."
pnpm tsup src/server.ts --format cjs --platform node --target node20 --outDir dist --no-splitting --no-minify

echo "Build completed successfully!"
