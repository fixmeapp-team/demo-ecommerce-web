# backend-php

Laravel (PHP) backend of the demo shop, and the reference implementation of the API contract in [`contracts/openapi.yaml`](../contracts/openapi.yaml). The structure is described in [`docs/architecture/backend-php-structure.md`](../docs/architecture/backend-php-structure.md).

- Laravel 13, PHP 8.4 (Composer resolves packages for PHP 8.4, the version in the Docker image)
- API only: no web pages, no frontend assets; every route lives in a module under `modules/` and is served under `/v1`
- Tests with Pest, formatting with Pint, static analysis with Larastan (level 6)

## Run it

Everything runs through Docker; PHP does not need to be installed on your machine.

```sh
./dev build
./dev up php       # starts MySQL and backend-php; the first start runs composer install and creates .env with an app key
./dev migrate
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

`/v1/health` is declared in `routes/api.php` and answered by `app/Http/Controllers/HealthCheckController.php`; the checks are in `app/Services`. To add a check, implement `App\Services\HealthCheck` and list the class in a module's service provider:

```php
protected array $healthCheckItems = [SearchIndexHealthCheck::class];
```

App-wide checks are registered in `app/Providers/AppServiceProvider.php` instead.

Checks must not throw and must not put error details in the response; they log the reason instead. The database check uses a connect timeout of `DB_CONNECT_TIMEOUT` seconds (default 2).

## Develop

| Command (from the repository root) | What it does |
|---|---|
| `./dev test php` | Runs all Pest tests (`tests/` and `modules/*/Tests/`) |
| `./dev lint php` | Runs Pint (`--test`) and Larastan |
| `./dev migrate` | Runs the migrations |
| `./dev composer …` | Runs Composer, e.g. `./dev composer update` |
| `./dev artisan …` | Runs `php artisan`, e.g. `./dev artisan tinker` |
| `./dev shell php` | Opens a shell in the container |

GitHub Actions runs the same checks on every pull request that touches `backend-php` (`.github/workflows/backend-php.yml`): Pest, Larastan and Pint, as three separate checks.

Tests use an in-memory SQLite database (see `phpunit.xml`); the app itself uses MySQL 8.4 (`demo_ecommerce` by default, from `DB_DATABASE` in `dev-docker/.env`), the database shared with `backend-rust` and `backend-go` (see `contracts/database.md`).

## Layout

```
app/             shared code with no business meaning: base classes, health checks, services
routes/api.php   app-wide /v1 routes (GET /v1/health)
modules/         one folder per business module: UserAccount, ProductCatalog, OrderProcessing
tests/           tests of app/, mirroring its folders (app/Models/BaseModel.php → tests/Feature/Models/BaseModelTest.php);
                 module tests mirror the module in modules/<Module>/Tests
```

Models, controllers, form requests, resources, exceptions and module service providers extend the base classes in `app/` (`App\Models\BaseModel`, `App\Http\Controllers\BaseController`, …); Actions are plain `final` classes with an `execute()` method. `tests/Unit/ArchitectureTest.php` enforces both.

There is no user model yet: the user module adds it, with its factory and seeder (#6). The `users` table already exists, from the first migration in `contracts/database.md`.
