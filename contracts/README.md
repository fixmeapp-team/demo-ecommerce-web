# API contract

`openapi.yaml` is the single source of truth for the shop API. `backend-php`, `backend-rust` and `backend-go` all implement exactly these endpoints, with the same requests, responses and errors, so the web app works with any of them.

The three backends also share one MySQL 8.4 database, `demo_ecommerce` by default (set with `DB_DATABASE` in `dev-docker/.env`). [`database.md`](database.md) is the contract for it: the tables, the migration names every backend uses, and the rules that let any backend run the migrations and read the others' data.

| File | Contract for |
|---|---|
| `openapi.yaml` | The HTTP API |
| `database.md` | The shared database schema and migrations |
| `fixtures/` | The demo shop that every backend's seeder loads |

## Rules

- Names and formats follow [`api-naming.md`](https://github.com/fixmeapp-team/fmavn-contracts/blob/main/docs/conventions/api-naming.md) in `fmavn-contracts`: `/v1` paths, `snake_case` fields, RFC 9457 errors with a stable `code`, cursor lists.
- The contract changes first. A pull request that changes an endpoint updates `openapi.yaml` and `CHANGELOG.md` before, or together with, the backend code. A schema change updates `database.md` first, then adds the same migration to all three backends.
- Any backend can run the migrations. All three use the same migration names and the same `migrations` table, so the second and third find nothing left to do.
- Within `/v1`, only additive changes: new endpoints, new optional fields, new enum values.

## Endpoints

| Area | Endpoints | Token |
|---|---|---|
| System | `GET /up`, `GET /v1/health`, `GET /v1/languages`, `GET /v1/markets` | No |
| Accounts | `POST /v1/auth/register`, `POST /v1/auth/login`, `POST /v1/auth/logout`, `GET /v1/me`, `PATCH /v1/me` | Register and login: no |
| Catalog | `GET /v1/categories`, `GET /v1/categories/{category_id}`, `GET /v1/products`, `GET /v1/products/{product_id}` | No |
| Cart | `GET /v1/me/cart`, `DELETE /v1/me/cart`, `POST /v1/me/cart/items`, `PATCH /v1/me/cart/items/{cart_item_id}`, `DELETE /v1/me/cart/items/{cart_item_id}` | Yes |
| Orders | `POST /v1/me/orders`, `GET /v1/me/orders`, `GET /v1/me/orders/{order_id}`, `POST /v1/me/orders/{order_id}/pay`, `POST /v1/me/orders/{order_id}/cancel` | Yes |
| Admin session | `POST /v1/admin/session`, `GET /v1/admin/session`, `DELETE /v1/admin/session`, `POST /v1/admin/session/two-factor-setup`, `POST /v1/admin/session/two-factor-setup/confirm`, `POST /v1/admin/session/two-factor-code`, `POST /v1/admin/session/recovery-code` | Signing in: no |
| Admin changes | `GET /v1/admin/changes` | Admin |
| Admin catalog | `GET/POST /v1/admin/categories`, `PATCH/DELETE /v1/admin/categories/{category_id}`, `GET/POST /v1/admin/products`, `GET/PATCH/DELETE /v1/admin/products/{product_id}`, `PUT/DELETE /v1/admin/products/{product_id}/listings/{market_code}` | Admin |
| Admin orders | `GET /v1/admin/orders`, `GET /v1/admin/orders/{order_id}`, `POST /v1/admin/orders/{order_id}/ship`, `POST /v1/admin/orders/{order_id}/deliver`, `POST /v1/admin/orders/{order_id}/cancel` | Admin |

Every list endpoint states in its description which fields it allows in `sort`, `filter[...]`, `q` and `include`, and its default sort. Every response states the error `code` values it can carry.

### Order status

| From | Action | To | Who |
|---|---|---|---|
| `pending_payment` | `pay` | `paid` | Customer |
| `paid` | `ship` | `shipped` | Admin |
| `shipped` | `deliver` | `delivered` | Admin |
| `pending_payment`, `paid` | `cancel` | `canceled` | Customer or admin |
| `shipped` | `cancel` | `canceled` | Admin |

Canceling puts the stock back. Any other transition answers `409 invalid_state`.

## Health checks

| Endpoint | Question it answers | Used by |
|---|---|---|
| `GET /up` | Is the process running? (liveness) | Restarting a stuck container |
| `GET /v1/health` | Can it serve requests right now? (readiness) | Docker health checks, CI waiting for a backend, monitoring |

`/up` is built into Laravel, Laravel for Rust and Laravel for Go. Only its status code is part of the contract; each framework returns its own HTML page. `/v1/health` returns JSON that is identical in all three backends. It is the only endpoint besides `/up` that needs no authentication.

## Calls from a browser

A browser lets a page read answers from another address only when the API allows that address (CORS). Every backend does the same for all `/v1` paths, errors included:

| | |
|---|---|
| Allowed origins | `CORS_ALLOWED_ORIGINS`, comma-separated; `http://localhost:5173` (the web app) by default. `ADMIN_WEB_ORIGINS`, the same for the admin app; `http://localhost:5174` by default. Never `*`. |
| Methods | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` |
| Request headers | `Accept`, `Accept-Language`, `Authorization`, `Content-Type`, `Idempotency-Key`, `X-Market` |
| Readable response headers | `Content-Language`, `Content-Market`, `Retry-After` |
| Cookies | Only for `/v1/admin` paths and only from `ADMIN_WEB_ORIGINS` (`Access-Control-Allow-Credentials: true`). Everywhere else callers send a bearer token |

### Admin sessions

The admin area does not use the shop's bearer tokens, which last until sign-out and which scripts can read: they get `401`, also those of admins. `POST /v1/admin/session` sets a cookie instead:

| | |
|---|---|
| Cookie | `admin_session`; `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/v1/admin`, no `Domain`. `ADMIN_COOKIE_SECURE=false` is for local development over HTTP only. |
| Ends | `ADMIN_SESSION_IDLE_MINUTES` (30) after the last request; `ADMIN_SESSION_LIFETIME_MINUTES` (720) after signing in at the latest |
| Changing requests | `Origin` must be one of `ADMIN_WEB_ORIGINS`; else `403 forbidden`. `SameSite` alone does not stop other sites on the same domain. |
| Role | Read from the database on every request, so removing it works at once |
| Failed sign-ins | 5 per minute for an account and address; `ADMIN_LOGIN_FAILURE_LIMIT` (20) per 15 minutes for an account from all addresses, see [Known addresses](#known-addresses). The shop's sign-in counts 20 per 15 minutes for admins too, and then answers even the right password with `401 invalid_credentials`. |

`SameSite=Strict` means that the admin app and the API must share a site, such as `admin.example.com` and `api.example.com`.

### Known addresses

Anybody who knows the email of an admin can cause failed sign-ins. So an address from which this admin finished a sign-in in the last 90 days is counted on its own: failures from elsewhere do not lock the admin out there. It has the same limits, for wrong passwords in the admin area and in the shop, and for wrong codes. The addresses are those of `admin.signed_in`, `admin.second_step_set_up` and `admin.recovery_code_used` in `admin_changes`. With IPv6, the first 64 bits count.

From a new address, an admin may still have to wait up to 15 minutes. Only a list of allowed networks prevents that.

### Allowed networks

`ADMIN_ALLOWED_NETWORKS` limits `/v1/admin` to IP addresses and ranges. Every other caller gets `404 not_found` for every path below it, the sign-in included and whatever they send, as if the path did not exist. The address is that of the connection; `X-Forwarded-For` counts only when a proxy in `TRUSTED_PROXIES` sends it. A wrong value stops the backend at the start. In production, an empty one does too: write `any` to leave the admin area open to everyone.

### Second step

A password alone does not open the admin area. After it, `next_step` of the session is:

1. `two_factor_setup` for an admin without an authenticator app. `POST …/two-factor-setup` with a setup code gives the secret, and `POST …/two-factor-setup/confirm` with a first code completes the session and gives ten recovery codes. Both are shown once.
2. `two_factor_code` for everybody else. `POST …/two-factor-code` or `POST …/recovery-code` completes the session.

Until then, every other admin endpoint answers `403 second_step_required`.

The codes are TOTP (RFC 6238) with SHA-1, six digits and 30 seconds. The codes of one step before and after work too, and every code works once. After five wrong codes, setup codes included, the next attempt ends the session and answers `429`; the account then waits up to 15 minutes, except at a known address. Wrong passwords at `confirm-password` are counted for that session only.

The setup code keeps out somebody who knows the password of a new admin and would otherwise be faster with an app of their own. Another admin makes it with `POST /v1/admin/users/{user_id}/setup-code`; the admin app does so when it gives the role. It is shown once, works until the setup is finished, for 24 hours at most, and only its hash is stored. Pass it on in another way than the password, such as by phone.

An admin who lost the app and the recovery codes needs someone with access to the server: `php artisan admin:reset-second-step <username or email>`. It prints a setup code, and the next sign-in starts the setup again. The first admin of a new server gets the setup code in the same way.

The secrets are encrypted with `TWO_FACTOR_KEY`, the same on every backend. Keep a copy: without it, every admin has to set up the app again.

### Users

1. A blocked user is signed out everywhere at once, and cannot sign in: `403 account_blocked`, only after the right password. The reason is for admins only. Orders already placed go on.
2. Blocking, unblocking and changing roles need a password entered within `ADMIN_PASSWORD_MINUTES` (5), at the sign-in or with `POST /v1/admin/session/confirm-password`. Else `403 password_confirmation_required`.
3. Admins cannot block themselves or remove their own `admin` role. As these changes happen one at a time, there is always at least one admin.
4. Admins cannot see or set passwords, delete users or change their names, emails and phones.

### Change log

Every change in the admin area leaves one record in `admin_changes`: who, when, from where, and the old and new values. A changing request that has no effect, or is refused, leaves none. Sign-ins of admins are recorded too, failed ones included.

1. The record is saved in the transaction of the change. If it cannot be saved, the change does not happen.
2. Only listed fields are recorded (`database.md`). Passwords, codes and secrets never are.
3. The API can only read records. They are kept until someone decides how long is right: they hold names and addresses.

## Testing

[`testing-contract/`](../testing-contract/README.md) checks a running backend, and the database it migrated, against these files. A new endpoint, error code or table needs a test there; the suite fails until it has one.

## Linting

The contract is checked with [Spectral](https://github.com/stoplightio/spectral) and the rules in `.spectral.yaml`: the standard OpenAPI rules plus snake_case field names, the `/v1` path prefix, and problem details for every error response.

```sh
cd dev-docker && make lint-contract
```

## Decisions

| Decision | Status |
|---|---|
| Money: VND only, or several currencies | Decided in #78: one currency for each market. Amounts are integers in the smallest unit, and prices are never converted. See [`markets.md`](../docs/architecture/markets.md). |
| Text in `vi` and `en` | Assumed, see epic #2. The default language is that of the default market, which admins choose (#87). Names of categories need it, the other one is optional. Products are named in the language of each market (#80). |
| Order code format `ORD-YYMM-NNNN` | Assumed, see epic #2. `api-naming.md` uses the `FMA-` prefix for other apps; this demo keeps `ORD-`. |
| Liveness at `/up`, readiness at `/v1/health` | Decided, epic #15 |
| One shared database for the three backends | Decided. Replaces `ecommerce_php`, `ecommerce_rust` and `ecommerce_go` with one database, `demo_ecommerce` by default, named by `DB_DATABASE`. |
| Database engine | Decided: MySQL 8.4 only. PostgreSQL is no longer used. |

Details the tickets left open, chosen in the contract (#3). Change them in review if needed:

| Question | Choice |
|---|---|
| Public products show the exact stock? (#7) | No: `is_in_stock` only. Admin endpoints show `stock_quantity`. |
| Cart limits (#9) | `quantity` 1–99 per item, at most 50 different products. |
| Shipping fee (#10) | `shipping_fee` field, always `0` in v1. |
| How to force a failed fake payment (#10) | `test_outcome: failed` in the pay request. |
| Admin cancel of a `shipped` order (#11) | Allowed, and puts the stock back. |
| Auto-cancel of unpaid orders after 30 minutes (#10) | Kept. `POST /v1/me/orders` mentions it; no endpoint changes. |
| Wrong username, email or password | `401 invalid_credentials`, never saying which one was wrong. |
| Password length | At least 8 characters. |
| Reusing an `Idempotency-Key` with a different body or market | `409 idempotency_key_reused`. |
| Admin sign-in with a customer's correct password | `401 invalid_credentials`, the same as a wrong password. |
| Unique fields already taken (`email`, `username`, `slug`, `sku`) | `422 validation_failed` with field code `already_taken`. |
