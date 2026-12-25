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
./dev fresh        # drops every table, migrates and loads the demo data
```

The API is served at http://localhost:8001.

## Demo data

`./dev fresh` (or `make seed-php` in `dev-docker/`) resets the database and loads the demo shop from [`contracts/fixtures/demo-shop.json`](../contracts/fixtures/README.md): 6 categories, 40 products in two markets, and 11 orders. The database is shared, so this resets the data of all three backends. `./dev seed` loads the demo data without deleting anything: demo rows go back to their original values, other rows stay.

| Role | Email | Username | Password |
|---|---|---|---|
| Admin | `admin@example.com` | `admin` | `demo-admin-password` |
| Customer | `an@example.com` | `an.nguyen` | `demo-an-password` |
| Customer | `binh@example.com` | `binh.tran` | `demo-binh-password` |
| Customer abroad | `emma@example.com` | `emma.carter` | `demo-emma-password` |

Sign in with the email or the username. These passwords are public, so the seeder refuses to run when `APP_ENV=production`.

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

## Sign-in

`POST /v1/auth/register` and `POST /v1/auth/login` return an `access_token`; send it as `Authorization: Bearer <token>`. Tokens are Sanctum's, stored in the format of `contracts/database.md`, so they work on all three backends. They stay valid until `POST /v1/auth/logout`.

Protect a route with middleware: `auth:sanctum` for any signed-in user, or `admin` alone for the admin area. `admin` checks the session cookie, its age, the page the request comes from and the role.

```php
Route::middleware('admin')->prefix('admin')->group(...);
```

Add `recent-password` to changes that decide who gets in: they then need a password entered within `ADMIN_PASSWORD_MINUTES` (5).

An admin also needs an authenticator app (`contracts/README.md`, "Second step"). For the demo admin, `php artisan admin:show-code` prints the current code, or add the secret `DEMOSHOPADMINONLYFORLOCALUSE2345` to an app. `php artisan admin:reset-second-step <login>` helps an admin who lost the app, and prints the setup code that the next sign-in asks for. `TWO_FACTOR_KEY` encrypts the secrets; make one with `openssl rand -base64 32`.

Sign-in allows 5 failed attempts per minute for each email and IP address, and sign-up 10 attempts per minute for each IP address. Change them with `AUTH_LOGIN_RATE_LIMIT` and `AUTH_REGISTER_RATE_LIMIT`.

## API conventions

Every endpoint gets these from `app/`; endpoint code does not repeat them. The rules themselves are in `contracts/openapi.yaml`.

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
| Anything else | `500 internal_error` with a `trace_id` and no details; the logs carry the same `trace_id` (also for `abort(500)`) |

A business error is a small class:

```php
final class OrderNotCancelableException extends BaseException
{
    public function getErrorCode(): string { return 'invalid_state'; }

    public function getHttpStatus(): int { return 409; }
}

throw new OrderNotCancelableException(__('order.already_delivered'));
```

Validation rule names become the contract's field codes: `unique` → `already_taken`, `email` → `invalid_email`, `exists` → `not_found`, `regex` → `invalid_format`, `url` → `invalid_url`, `in` → `invalid_value`; `min`/`max`, `between` and `size` → `too_short`/`too_long` for text (by the limit that was missed) and `out_of_range` for numbers. `Password` gives `too_short`/`too_long` for the length and `invalid_format` for missing letters, numbers or symbols. Every `required_*` rule (`required_if`, `required_with`, …) gives `required`, and a closure rule gives `invalid_value`. Other rules use their own name (`required`). A custom rule class in `app/Rules` gives its own name: `InvalidPhone` → `invalid_phone`.

When an Action refuses a field after validation passed, it throws `InvalidFieldException` with the `FieldError` items, which looks the same to the client. `UniqueFieldGuard` does that when two requests save the same unique value at once.

### Repeated requests

Add `idempotency` (the key is optional) or `idempotency:required` after `auth:sanctum` to make a `POST` safe to repeat: with the same `Idempotency-Key` header, the first successful response comes back and nothing runs again.

```php
Route::post('orders', ...)->middleware('idempotency:required');
```

The key is saved in the same transaction as the request's changes. Failed requests save nothing, so their key can be used again.

### Calls from a browser

`config/cors.php` lets the web app call `/v1`. Set `CORS_ALLOWED_ORIGINS` (comma-separated, no path) when it runs on another address, and `ADMIN_WEB_ORIGINS` for the admin app. `config/admin.php` holds the settings of the admin area; `contracts/README.md` ("Admin sessions") explains them.

### Language

`Accept-Language` picks `vi` or `en` for every request, or the language of the default market (`App\Services\DefaultLanguage`), and the response says which in `Content-Language`. Titles and messages come from `lang/{vi,en}/` (`problem.php`, `validation.php`). `GET /v1/languages` lists the supported languages; `App\Enums\LanguageCode` is the one list to change.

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
        return [...TranslatedText::forEveryLanguage('name'), 'sku'];
    }
}

public function listProducts(ListProductRequest $listRequest, CursorPaginator $cursorPaginator): JsonResponse
{
    return $cursorPaginator->paginate(ProductItem::query(), $listRequest->getListQuery())
        ->makeJsonResponse(ProductResource::class, $listRequest);
}
```

- `limit` 1–100 (default 20), `sort` (default `-created_at`, `id` is always added as the last key), `filter[field]=a,b`, `filter[field][gte|lte]=…` for integer and timestamp fields, `q`, `include`, `include_total=true`.
- Anything not declared, not valid, or sent empty (`?cursor=`) is `400 bad_request` with one `errors` item each (`not_sortable`, `not_filterable`, `not_includable`, `invalid_value`); it is never ignored.
- `next_cursor` is signed with `APP_KEY`, lasts 24 hours and only works with the same `sort`, filters and `q`; otherwise `400 invalid_cursor`.
- `filter[field]=null` finds rows without a value, for fields declared with `new ListFilterField('parent_id', FilterValueType::UuidValue, isNullable: true)`.
- `filterOperator: FilterCondition::PRESENT_OPERATOR` makes a true/false filter on "has a value", `MISSING_TEXT_OPERATOR` finds multi-language texts without a language, and `relationName` filters by a column of related rows.
- Sort columns are plain columns. For a multi-language column, use `TranslatedText::forRequestLanguage('name')` to sort by the request language (falling back to the default language, then to any other), and `...TranslatedText::forEveryLanguage('name')` to search it. A cursor of a name sort only works in the language it was made for.
- Rows with `NULL` come first ascending and last descending.
- A detail endpoint that accepts `include` takes a `DetailRequest` subclass, which gives `getIncludeRelationItems()`.

## Scheduled work

| When | What |
|---|---|
| Every minute | `CancelUnpaidOrders` cancels orders unpaid for 30 minutes (`ORDER_UNPAID_TIMEOUT_MINUTES`) and puts their stock back |
| Every hour | Idempotency keys older than 24 hours are deleted |

The scheduler does not start by itself. Run it with `./dev artisan schedule:work`; it needs no queue worker.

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
routes/api.php   app-wide /v1 routes (GET /v1/health, GET /v1/languages)
modules/         one folder per business module: UserAccount, ProductCatalog, ShoppingCart, OrderProcessing
tests/           tests of app/, mirroring its folders (app/Models/BaseModel.php → tests/Feature/Models/BaseModelTest.php);
                 module tests mirror the module in modules/<Module>/Tests
```

Models, controllers, form requests, resources, exceptions and module service providers extend the base classes in `app/` (`App\Models\BaseModel`, `App\Http\Controllers\BaseController`, …); Actions are plain `final` classes with an `execute()` method. `tests/Unit/ArchitectureTest.php` enforces both.
