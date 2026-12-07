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

`/v1/health` lives in `modules/SharedKernel`. A module adds a check by implementing `Modules\SharedKernel\Services\HealthCheck` and tagging the class in its service provider:

```php
$this->app->tag([SearchIndexHealthCheck::class], HealthCheckRunner::HEALTH_CHECK_TAG);
```

Checks must not throw and must not put error details in the response; they log the reason instead. The database check uses a connect timeout of `DB_CONNECT_TIMEOUT` seconds (default 2).

## API conventions

Every endpoint gets these from `modules/SharedKernel`; endpoint code does not repeat them. The rules themselves are in `contracts/openapi.yaml`.

### Errors

Every error is `application/problem+json` (RFC 9457), rendered by `ProblemDetailRenderer` (registered in `bootstrap/app.php`):

| Thrown | Status and `code` |
|---|---|
| A `BaseException` subclass | Its own `getHttpStatus()` and `getErrorCode()`; its message becomes `detail`, and `getFieldErrorItems()` fills `errors` |
| Validation (`$request->validate()`, form requests) | `422 validation_failed`, one `errors` item per failed rule |
| `AuthenticationException` | `401 unauthenticated` |
| `AuthorizationException` | `403 forbidden` |
| `ModelNotFoundException`, unknown path | `404 not_found` |
| Wrong method | `405 method_not_allowed` |
| Throttling | `429 rate_limited`, with `Retry-After` |
| Malformed JSON body | `400 bad_request` |
| Anything else | `500 internal_error` with a `trace_id` and no details; the logs carry the same `trace_id` |

A business error is a small class:

```php
final class OrderNotCancelableException extends BaseException
{
    public function getErrorCode(): string { return 'invalid_state'; }

    public function getHttpStatus(): int { return 409; }
}

throw new OrderNotCancelableException(__('order.already_delivered'));
```

Validation rule names become the contract's field codes: `unique` → `already_taken`, `email` → `invalid_email`, `exists` → `not_found`, `regex` → `invalid_format`, `url` → `invalid_url`, `in` → `invalid_value`; `min`/`max` → `too_short`/`too_long` for text and `out_of_range` for numbers. Other rules use their own name (`required`). A custom rule class `InvalidPhone` gives `invalid_phone`.

### Language

`Accept-Language` picks `vi` or `en` (default `vi`) for every request, and the response says which in `Content-Language`. Titles and messages come from `lang/{vi,en}/` (`problem.php`, `validation.php`). `GET /v1/languages` lists the supported languages; `Modules\SharedKernel\Enums\LanguageCode` is the one list to change.

### Lists

A list endpoint takes a `ListRequest` subclass that declares what may be sorted, filtered, searched and included, and hands its `ListQuery` to `CursorPaginator`:

```php
final class ListProductRequest extends ListRequest
{
    protected function getSortableFieldMap(): array
    {
        return ['price' => 'price', 'created_at' => 'created_at'];
    }

    protected function getFilterFieldMap(): array
    {
        return [
            'category_id' => new ListFilterField('category_id', FilterValueType::UuidValue),
            'price' => new ListFilterField('price', FilterValueType::IntegerValue),
        ];
    }

    protected function getSearchColumnItems(): array
    {
        return ['sku'];
    }
}

public function listProducts(ListProductRequest $listRequest, CursorPaginator $cursorPaginator): JsonResponse
{
    return $cursorPaginator->paginate(ProductItem::query(), $listRequest->getListQuery())
        ->makeJsonResponse(ProductResource::class, $listRequest);
}
```

- `limit` 1–100 (default 20), `sort` (default `-created_at`, `id` is always added as the last key), `filter[field]=a,b`, `filter[field][gte|lte]=…` for integer and timestamp fields, `q`, `include`, `include_total=true`.
- Anything not declared, or not valid, is `400 bad_request` with one `errors` item each (`not_sortable`, `not_filterable`, `not_includable`, `invalid_value`); it is never ignored.
- `next_cursor` is signed with `APP_KEY`, lasts 24 hours and only works with the same `sort`, filters and `q`; otherwise `400 invalid_cursor`.
- Sort columns must be `NOT NULL` plain columns (the cursor compares their values).

## Develop

| Command (from the repository root) | What it does |
|---|---|
| `./dev test php` | Runs all Pest tests (`tests/` and `modules/*/Tests/`) |
| `./dev lint php` | Runs Pint (`--test`) and Larastan |
| `./dev migrate` | Runs the migrations |
| `./dev composer …` | Runs Composer, e.g. `./dev composer update` |
| `./dev artisan …` | Runs `php artisan`, e.g. `./dev artisan tinker` |
| `./dev shell php` | Opens a shell in the container |

Tests use an in-memory SQLite database (see `phpunit.xml`); the app itself uses MySQL 8.4 (`demo_ecommerce` by default, from `DB_DATABASE` in `dev-docker/.env`), the database shared with `backend-rust` and `backend-go` (see `contracts/database.md`).

## Layout

```
app/         framework wiring only
modules/     one folder per module: SharedKernel, UserAccount, ProductCatalog, OrderProcessing
tests/       app-wide tests; module tests live in modules/<Module>/Tests
```

Models, controllers, form requests, resources, exceptions and module service providers extend the base classes in `modules/SharedKernel` (`BaseModel`, `BaseController`, …); Actions are plain `final` classes with an `execute()` method. `tests/Unit/ArchitectureTest.php` enforces both.

The default `users` table, `User` model and `UserFactory` from the Laravel skeleton stay until the `UserAccount` module replaces them (#6).
