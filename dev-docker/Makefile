# Kept for muscle memory: every target runs the root ./dev script, which is the one
# place the commands live. Prefer ./dev from the repository root (./dev help).

DEV := ../dev

.PHONY: help env build up down restart logs ps health db lint-contract test-php lint-php migrate-php seed-php contract-test \
	new-php new-rust new-go new-web \
	shell-php shell-rust shell-go shell-web

help: ## Show the available targets
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-14s %s\n", $$1, $$2}'
	@echo
	@echo "All of these run ../dev. See ./dev help for every command."

env: ## Create .env from .env.example
	@$(DEV) env

build: ## Build the dev images
	@$(DEV) build

up: ## Start all services in the background
	@$(DEV) up

down: ## Stop all services
	@$(DEV) down

restart: ## Restart all services
	@$(DEV) restart

logs: ## Follow logs (make logs s=go for one service)
	@$(DEV) logs $(s)

ps: ## List running services
	@$(DEV) ps

health: ## Show the health of every service and each backend's /v1/health answer
	@$(DEV) health

db: ## Open a MySQL console on the shared database
	@$(DEV) db

lint-contract: ## Lint the API contract (contracts/openapi.yaml)
	@$(DEV) lint-contract

test-php: ## Run the backend-php tests (Pest)
	@$(DEV) test php

lint-php: ## Run Pint and Larastan on backend-php
	@$(DEV) lint php

migrate-php: ## Run the backend-php migrations
	@$(DEV) migrate php

seed-php: ## Drop every table, migrate again and load the demo data (all backends share it)
	@$(DEV) fresh

contract-test: ## Check a running backend against the API contract (make contract-test target=php)
	@$(DEV) contract-test $(or $(target),php)

new-php: ## Scaffold the Laravel (PHP) project into backend-php
	@$(DEV) new php

new-rust: ## Scaffold the Laravel for Rust project into backend-rust
	@$(DEV) new rust

new-go: ## Scaffold the Laravel for Go project into backend-go
	@$(DEV) new go

new-web: ## Scaffold the React (Vite) project into web
	@$(DEV) new web

shell-php: ## Open a shell in the PHP container
	@$(DEV) shell php

shell-rust: ## Open a shell in the Rust container
	@$(DEV) shell rust

shell-go: ## Open a shell in the Go container
	@$(DEV) shell go

shell-web: ## Open a shell in the web container
	@$(DEV) shell web
