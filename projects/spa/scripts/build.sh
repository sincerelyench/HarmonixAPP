#!/bin/bash
set -Eeuo pipefail

cd "$(dirname "$0")/.."

export NEXT_PUBLIC_BASE_PATH="${NEXT_PUBLIC_BASE_PATH:-/spa}"
export NEXT_PUBLIC_HARMONIX_API_BASE="${NEXT_PUBLIC_HARMONIX_API_BASE:-https://yqchen.blog/ha/api/v1}"
export COZE_PROJECT_ENV="${COZE_PROJECT_ENV:-PROD}"

echo "NEXT_PUBLIC_BASE_PATH=${NEXT_PUBLIC_BASE_PATH}"
echo "NEXT_PUBLIC_HARMONIX_API_BASE=${NEXT_PUBLIC_HARMONIX_API_BASE}"

pnpm install --prefer-frozen-lockfile --prefer-offline --reporter=append-only || pnpm install --reporter=append-only

echo "Building Someone SPA (basePath=${NEXT_PUBLIC_BASE_PATH})..."
pnpm next build

echo "Bundling custom server..."
pnpm tsup src/server.ts --format cjs --platform node --target node20 --outDir dist --no-splitting --no-minify

echo "Build completed."
