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

The API is served at http://localhost:8001. `GET /up` answers when the app is running.

## Develop

| Command (in `dev-docker`) | What it does |
|---|---|
| `make test-php` | Runs all Pest tests (`tests/` and `modules/*/Tests/`) |
| `make lint-php` | Runs Pint (`--test`) and Larastan |
| `make migrate-php` | Runs the migrations |
| `make shell-php` | Opens a shell in the container, for `php artisan …` and `composer …` |

Tests use an in-memory SQLite database (see `phpunit.xml`); the app itself uses PostgreSQL (`ecommerce_php`).

## Layout

```
app/         framework wiring only
modules/     one folder per module: SharedKernel, UserAccount, ProductCatalog, OrderProcessing
tests/       app-wide tests; module tests live in modules/<Module>/Tests
```

The default `users` table, `User` model and `UserFactory` from the Laravel skeleton stay until the `UserAccount` module replaces them (#6).
