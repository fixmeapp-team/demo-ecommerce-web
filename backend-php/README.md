# backend-php

Laravel (PHP) backend of the demo shop, and the reference implementation of the API contract in [`contracts/openapi.yaml`](../contracts/openapi.yaml). The structure is described in [`docs/architecture/backend-php-structure.md`](../docs/architecture/backend-php-structure.md).

- Laravel 13, PHP 8.4 (Composer resolves packages for PHP 8.4, the version in the Docker image)
- API only: no web pages, no frontend assets; every route lives in a module under `modules/` and is served under `/v1`
- Tests with Pest, formatting with Pint, static analysis with Larastan (level 6)

## Run it

Everything runs through Docker; PHP does not need to be installed on your machine.

```sh
cd dev-docker
make build
make up            # first start runs composer install and creates .env with an app key
make migrate-php
```

The API is served at http://localhost:8001.

## Health checks

| Endpoint | Answers | Response |
|---|---|---|
| `GET /up` | Is the process running? (liveness) | `200` with Laravel's HTML page; built into Laravel |
| `GET /v1/health` | Can it serve requests? (readiness) | `200` JSON with each check, or `503` problem details listing the failed checks |

```sh
curl -i http://localhost:8001/v1/health
# {"status":"ok","checks":[{"name":"database","status":"ok"}]}
```

`/v1/health` lives in `modules/SharedKernel`. A module adds a check by implementing `Modules\SharedKernel\Services\HealthCheck` and tagging the class in its service provider:

```php
$this->app->tag([SearchIndexHealthCheck::class], HealthCheckRunner::HEALTH_CHECK_TAG);
```

Checks must not throw and must not put error details in the response; they log the reason instead. The database check uses a connect timeout of `DB_CONNECT_TIMEOUT` seconds (default 2).

## Develop

| Command (in `dev-docker`) | What it does |
|---|---|
| `make test-php` | Runs all Pest tests (`tests/` and `modules/*/Tests/`) |
| `make lint-php` | Runs Pint (`--test`) and Larastan |
| `make migrate-php` | Runs the migrations |
| `make shell-php` | Opens a shell in the container, for `php artisan …` and `composer …` |

Tests use an in-memory SQLite database (see `phpunit.xml`); the app itself uses PostgreSQL (`demo_ecommerce` by default, from `DB_DATABASE` in `dev-docker/.env`), the database shared with `backend-rust` and `backend-go` (see `contracts/database.md`).

## Layout

```
app/         framework wiring only
modules/     one folder per module: SharedKernel, UserAccount, ProductCatalog, OrderProcessing
tests/       app-wide tests; module tests live in modules/<Module>/Tests
```

Models, controllers, form requests, resources, exceptions and module service providers extend the base classes in `modules/SharedKernel` (`BaseModel`, `BaseController`, …); Actions are plain `final` classes with an `execute()` method. `tests/Unit/ArchitectureTest.php` enforces both.

The default `users` table, `User` model and `UserFactory` from the Laravel skeleton stay until the `UserAccount` module replaces them (#6).
