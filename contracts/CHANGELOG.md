# Changelog

All changes to `openapi.yaml`. Within `/v1`, only additive changes are allowed.

## Unreleased

### Added
- A new admin needs a setup code (#98): `POST /v1/admin/users/{user_id}/setup-code`, `has_second_step` in `AdminUser`, and the table `admin_setup_codes`.
- Admins manage the markets (#87): `GET /v1/admin/markets` and `PATCH /v1/admin/markets/{market_code}`, and the field error code `not_changeable`.
- Orders in each market (#83): `placeOrder` takes `X-Market`, `Order` has `market_code`, addresses have `region`, `postal_code` and `country_code`, `Market` has `country_code`, and the admin list takes `market`.
- A cart in each market (#82): the cart endpoints take `X-Market`, and `Cart` has `market_code`.
- Admins offer products in each market on its own (#81): `PUT` and `DELETE /v1/admin/products/{product_id}/listings/{market_code}`, `listings` in `AdminProduct`, and `market` and `filter[is_offered]` in the admin list.
- Listings (#80): the table `product_listings`, with the name, description, price and visibility of a product in each market.
- Markets (#79): `GET /v1/markets`, the table `markets`, the header `X-Market` for the catalog, `Content-Market` in its answers, and the error code `unknown_market`. `Currency` also allows `USD`.
- The default language is a setting (#75): `GET` and `PATCH /v1/admin/settings`, the table `shop_settings`, the error code `names_missing`, and `filter[missing_language]` in the admin lists of products and categories.
- Admins manage users (#73): `GET /v1/admin/users`, `GET /v1/admin/users/{user_id}`, `POST …/block`, `POST …/unblock` and `PUT …/roles`; `POST /v1/admin/session/confirm-password`; the error codes `account_blocked` and `password_confirmation_required`; the columns `users.blocked_at`, `users.blocked_reason` and `personal_access_tokens.password_confirmed_at`.
- `/v1/admin` can be limited to networks with `ADMIN_ALLOWED_NETWORKS`; others get `404 not_found` (#71).
- `GET /v1/admin/changes` and the table `admin_changes`: a record of every admin change and sign-in (#70).
- Second step of signing in to the admin area (#69): `POST /v1/admin/session/two-factor-setup`, `…/two-factor-setup/confirm`, `…/two-factor-code` and `…/recovery-code`, `next_step` in `AdminSession`, the error code `second_step_required`, and the tables `two_factor_secrets` and `recovery_codes`.
- Admin sessions (#68): `POST`, `GET` and `DELETE /v1/admin/session` with the `admin_session` cookie (`adminSession` security scheme). Sessions are rows of `personal_access_tokens`.
- All v1 shop endpoints (#3): accounts (`/v1/auth/*`, `/v1/me`), catalog (`/v1/categories`, `/v1/products`), cart (`/v1/me/cart`), orders (`/v1/me/orders`), admin catalog (`/v1/admin/categories`, `/v1/admin/products`) and admin orders (`/v1/admin/orders`).
- `GET /v1/languages`: the supported languages (#3).
- `bearerAuth` security scheme.
- `database.md`: the shared database contract. One MySQL 8.4 database for all three backends (`demo_ecommerce` by default, set with `DB_DATABASE`), the migration list and every table's columns. `CHECK` constraints are named `<table>_<column>_check` (#6).
- Shared list parameters (`limit`, `cursor`, `q`, `include_total`), the `ListPage` shape and shared error responses that list their `code` values.
- `GET /up`: liveness check (#16).
- `GET /v1/health`: readiness check with the `database` check (#16).
- Shared schemas: `ProblemDetail`, `FieldError`, `HealthReport`, `HealthCheck`, `HealthStatus`.
- Upper limits for `price`, `stock_quantity` and `position` in the admin catalog requests (#8).
- `NoStore` header: `Cache-Control` must include `no-store`; other directives may follow.

### Changed
- Failed sign-ins of an admin are counted separately for addresses that the admin has signed in from before, and in production `ADMIN_ALLOWED_NETWORKS` needs a value, which may be `any` (#99).
- `POST /v1/admin/session/two-factor-setup` takes the setup code of the admin, and answers `422` without the right one (#98).
- `CreateCategoryRequest` no longer says that `vi` is required (#88): the default language is. The demo data has customers, products and orders for both markets.
- The default language is the language of the default market (#87). It replaces the setting of #75: `GET` and `PATCH /v1/admin/settings` and the table `shop_settings` are removed before any release. The change log has `market.updated` instead of `settings.updated`.
- `country_code` of a shipping address is required, and `name` of an order's item is plain text in the language of its market (#83). Sorting the admin list of orders by `total` needs `market`. The market is part of what an `Idempotency-Key` stands for.
- `subtotal` and `total` of a cart leave out items that are not available (#82). `carts` has one row per user and market.
- `name`, `description`, `price`, `currency` and `is_active` leave `AdminProduct`, `CreateProductRequest`, `UpdateProductRequest` and the table `products` (#81): they are in the listings. Creating a product takes at least one. In the admin list, sorting by `price` or `name` needs `market`, and `filter[is_active]` and `filter[missing_language]` are gone. `names_missing` counts categories only. The change log names the market: `price.intl`.
- The shop shows each market its own products (#80): `name` and `description` of `Product`, and `name` of a cart's product, are plain text in the market's language, `price` and `currency` are the market's. Search, filters and sorting follow the market, and a cursor belongs to it. Categories without a name in the market's language are not listed; as `category` of a product they are `null`.
- `vi` is no longer always present in multi-language text: the default language is (#75).
- Signing in answers `403 account_blocked` for a blocked user, after the right password only (#73).
- `/v1/admin/*` accepts only the session cookie. A bearer token answers `401 unauthenticated`. `AdminSession` has `recovery_codes_left`, `idle_limit_seconds` and `latest_end_in_seconds` (#72).
- `PATCH` on categories and products changes only the languages sent inside `name` and `description` (#8).
- `DELETE /v1/admin/products/{product_id}`: cart items of the product are kept and flagged, as `CartItem` already said (#8).
- `products.category_id` may be null, only on deleted products, so a category with no other products can be deleted (#8).
- Cart: a `quantity` above the stock is accepted and flagged; only a product with no stock is refused. `subtotal` includes unavailable items (#9).
- Orders: only successful responses are kept for an `Idempotency-Key`, `request_hash` is defined exactly, and unpaid orders may be canceled after 30 minutes (#10).
- Demo data for every backend's seeder: `fixtures/demo-shop.json` (#12).
- `personal_access_tokens.id` is `bigint unsigned`, as Laravel creates it (#13).
- A request body that is not a JSON object is `400 bad_request` (#13).
- Text in a request body is trimmed, and empty text counts as `null` (#13).
- A request body that is not `application/json` is `400 bad_request` (#6).
- Passwords are at most 72 bytes, the most that bcrypt uses (#6).
- Users have `first_name`, `middle_name` and `last_name` instead of `name`, an optional unique `username`, and `phone_country_code` next to `phone` (#6).
- Users can have several roles: `roles` is a list and replaces `role`. New tables `roles` and `user_roles` (#6).
- Signing in takes `login`, a username or an email, instead of `email` (#6).
- Signing in needs the exact email apart from its case: `ádmin@` is not `admin@`, although the collation finds it (#6).
- Calls from a browser: which origins, request headers and response headers every backend allows, in `README.md` (#43).
