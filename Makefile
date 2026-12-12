.PHONY: up down logs backend-install backend-run backend-smoke backend-seed backend-purge-demo backend-test backend-lint backend-typecheck frontend-install frontend-dev frontend-build frontend-lint frontend-test ngrok-probe ngrok-agent-state ngrok-timeline ngrok-collect check verify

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

# HX-19: seed_demo.py only purges demo users 101–115 (no re-seed).
backend-seed: backend-purge-demo

backend-purge-demo:
	. .venv/bin/activate && python backend/scripts/seed_demo.py

backend-test:
	. .venv/bin/activate && pytest backend/tests

# Fast critical-path gate (no Docker/Doubao). See docs/verification.md
verify:
	bash scripts/verify_smoke.sh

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

ngrok-probe:
	PYTHONPATH=backend .venv/bin/python backend/scripts/ngrok_diag.py probe --url $(URL) --output $(OUT) --interval $(or $(INTERVAL),5) $(if $(filter 1,$(INSECURE)),--insecure,)

ngrok-agent-state:
	PYTHONPATH=backend .venv/bin/python backend/scripts/ngrok_diag.py agent-state --output $(OUT) --interval $(or $(INTERVAL),5)

ngrok-timeline:
	PYTHONPATH=backend .venv/bin/python backend/scripts/ngrok_diag.py timeline --probe-log $(PROBE_LOG) --state-log $(STATE_LOG) --ngrok-log $(NGROK_LOG) --window-seconds $(or $(WINDOW),10)

ngrok-collect:
	bash backend/scripts/ngrok_diag_collect.sh $(if $(URL),--url $(URL),) --duration $(or $(DURATION),600) --interval $(or $(INTERVAL),5) --window $(or $(WINDOW),10) --out-dir $(or $(OUT_DIR),/tmp/ngrok-diag) $(if $(NGROK_LOG),--ngrok-log $(NGROK_LOG),) $(if $(filter 1,$(INSECURE)),--insecure,)

check: frontend-lint frontend-test frontend-build backend-lint backend-typecheck backend-test
