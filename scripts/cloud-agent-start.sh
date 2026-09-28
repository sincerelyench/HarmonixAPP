#!/usr/bin/env bash
# Per-boot runtime: Docker daemon, Postgres, Redis, optional MinIO, demo seed.
# Exits after services are ready. App servers are separate terminals.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! docker info >/dev/null 2>&1; then
  sudo service docker start || true
  if [[ -S /var/run/docker.sock ]] && ! docker info >/dev/null 2>&1; then
    sudo chmod 666 /var/run/docker.sock || true
  fi
  ready=0
  for _ in $(seq 1 30); do
    if docker info >/dev/null 2>&1; then
      ready=1
      break
    fi
    sleep 1
  done
  if [[ "$ready" -ne 1 ]]; then
    echo "Docker daemon did not become ready" >&2
    exit 1
  fi
fi

docker compose up -d postgres redis

pg_ready=0
for _ in $(seq 1 30); do
  if docker compose exec -T postgres pg_isready -U harmonix -d harmonix >/dev/null 2>&1; then
    pg_ready=1
    break
  fi
  sleep 2
done
if [[ "$pg_ready" -ne 1 ]]; then
  echo "Postgres did not become healthy" >&2
  docker compose ps >&2 || true
  exit 1
fi

if docker compose up -d minio; then
  echo "MinIO is up"
else
  echo "MinIO did not start; verification uploads are unavailable" >&2
fi

if [[ ! -x .venv/bin/python ]]; then
  echo "Missing .venv. Run scripts/cloud-agent-install.sh first." >&2
  exit 1
fi

# shellcheck disable=SC1091
source .venv/bin/activate
python backend/scripts/seed_demo.py
echo "Demo users 101-115 seeded"
