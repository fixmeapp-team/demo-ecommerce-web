# Run from the dev-docker folder (`make <target>`) or from the repo root (`make -C dev-docker <target>`).

export HOST_UID ?= $(shell id -u)
export HOST_GID ?= $(shell id -g)

COMPOSE := docker compose -f compose.yaml
SERVICES := backend-php backend-rust backend-go web

.PHONY: help env build up down restart logs ps health psql lint-contract test-php lint-php migrate-php \
	new-php new-rust new-go new-web \
	shell-php shell-rust shell-go shell-web

help: ## Show the available targets
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-12s %s\n", $$1, $$2}'

env: ## Create .env from .env.example
	@test -f .env || cp .env.example .env

build: env ## Build the dev images
	$(COMPOSE) build

up: env ## Start all services in the background
	$(COMPOSE) up -d

down: ## Stop all services
	$(COMPOSE) down

restart: down up ## Restart all services

logs: ## Follow logs (make logs s=backend-go for one service)
	$(COMPOSE) logs -f $(s)

ps: ## List running services
	$(COMPOSE) ps

health: ## Show the health of every service and each backend's /v1/health answer
	@$(COMPOSE) ps --all --format 'table {{.Service}}\t{{.State}}\t{{.Health}}'
	@echo
	@for backend_service in backend-php backend-rust backend-go; do \
		printf '%-13s ' "$$backend_service"; \
		$(COMPOSE) exec -T $$backend_service curl -s -m 3 http://localhost:8000/v1/health 2>/dev/null \
			|| printf 'no answer (not running, or the project is not scaffolded yet)'; \
		echo; \
	done

lint-contract: env ## Lint the API contract (contracts/openapi.yaml)
	$(COMPOSE) run --rm --no-deps -w /workspace/contracts web npx -y @stoplight/spectral-cli@6.15.0 lint openapi.yaml --ruleset .spectral.yaml

psql: ## Open psql on the shared database (DB_DATABASE)
	$(COMPOSE) exec postgres sh -c 'psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"'

test-php: ## Run the backend-php tests (Pest)
	$(COMPOSE) exec backend-php php artisan test

lint-php: ## Run Pint and Larastan on backend-php
	$(COMPOSE) exec backend-php composer lint

migrate-php: ## Run the backend-php migrations
	$(COMPOSE) exec backend-php php artisan migrate --no-interaction

new-php: env ## Scaffold the Laravel (PHP) project into backend-php
	$(COMPOSE) run --rm --no-deps backend-php bash /workspace/dev-docker/scripts/new-app.sh php

new-rust: env ## Scaffold the Laravel for Rust project into backend-rust
	$(COMPOSE) run --rm --no-deps backend-rust bash /workspace/dev-docker/scripts/new-app.sh rust

new-go: env ## Scaffold the Laravel for Go project into backend-go
	$(COMPOSE) run --rm --no-deps backend-go bash /workspace/dev-docker/scripts/new-app.sh go

new-web: env ## Scaffold the React (Vite) project into web
	$(COMPOSE) run --rm --no-deps web bash /workspace/dev-docker/scripts/new-app.sh web

shell-php: ## Open a shell in the PHP container
	$(COMPOSE) exec backend-php bash

shell-rust: ## Open a shell in the Rust container
	$(COMPOSE) exec backend-rust bash

shell-go: ## Open a shell in the Go container
	$(COMPOSE) exec backend-go bash

shell-web: ## Open a shell in the web container
	$(COMPOSE) exec web bash
