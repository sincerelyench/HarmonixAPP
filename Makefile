.PHONY: up down logs backend-install backend-run backend-smoke backend-seed backend-test backend-lint backend-typecheck frontend-install frontend-dev frontend-build frontend-lint frontend-test check

up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f --tail=200

backend-install:
	python3 -m venv .venv && . .venv/bin/activate && pip install -r backend/requirements.txt

backend-run:
	. .venv/bin/activate && uvicorn app.main:app --reload --app-dir backend

backend-smoke:
	. .venv/bin/activate && python backend/scripts/smoke_e2e.py

backend-seed:
	. .venv/bin/activate && python backend/scripts/seed_demo.py

backend-test:
	. .venv/bin/activate && pytest backend/tests

backend-lint:
	. .venv/bin/activate && ruff check backend/app backend/tests

backend-typecheck:
	. .venv/bin/activate && mypy backend/app

frontend-install:
	npm --prefix frontend install

frontend-dev:
	npm --prefix frontend run dev

frontend-build:
	npm --prefix frontend run build

frontend-lint:
	npm --prefix frontend run lint

frontend-test:
	npm --prefix frontend run test

check: frontend-lint frontend-test frontend-build backend-lint backend-typecheck backend-test
