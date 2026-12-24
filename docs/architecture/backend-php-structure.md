# backend-php structure

How the Laravel (PHP) backend is organized. `backend-php` is the reference implementation: `backend-rust` and `backend-go` use the same module names, the same operation names and the same API contract, so the three can be compared side by side.

Names follow the [`naming-conventions`](../../.claude/skills/naming-conventions/SKILL.md) skill. Names on the wire (paths, JSON fields) follow the API contract, not this document.

## Modules

Business code is split into modules under `backend-php/modules/`. A module owns one business area: its models, tables, HTTP endpoints, operations, routes and tests.

Code with no business meaning that every module uses (base classes, error format, pagination, translated text, locale, idempotency, health checks) lives in Laravel's default places: `app/`, `routes/api.php`, `lang/` and `tests/`. Anyone who knows Laravel finds it where they expect it.

| Module | Owns | Tables |
|---|---|---|
| `UserAccount` | Users, roles, sign-in, profile | `users`, `roles`, `user_roles`, `personal_access_tokens` |
| `ProductCatalog` | Products and their categories | `categories`, `products` |
| `ShoppingCart` | Each customer's carts, one per market | `carts`, `cart_items` |
| `OrderProcessing` | Orders and order line items | `orders`, `order_items`, `order_code_sequences` |

Later features become new modules (for example `MarketPricing`) or additions to an existing one, without changing this layout.

## Folder tree

```
backend-php/
├── app/                                         # shared code, namespace App\
│   ├── Models/
│   │   ├── BaseModel.php                        # parent of every model
│   │   └── IdempotencyKey.php                   # deleted after 24 hours by model:prune
│   ├── Enums/
│   │   ├── HealthStatus.php
│   │   ├── CurrencyCode.php                     # VND, the only currency of v1
│   │   ├── LanguageCode.php                     # vi (default), en; reads Accept-Language
│   │   └── FilterValueType.php                  # how a list filter's value is checked
│   ├── Exceptions/
│   │   ├── BaseException.php                    # parent of every business exception
│   │   ├── InvalidFieldException.php            # 422 from a business rule, naming the field
│   │   ├── IdempotencyKeyReusedException.php    # 409 idempotency_key_reused
│   │   ├── InvalidListQueryException.php        # 400 bad_request for list parameters
│   │   └── InvalidCursorException.php           # 400 invalid_cursor
│   ├── Rules/                                   # validation rules, named after their error code
│   │   ├── InvalidPhone.php                     # invalid_phone unless E.164
│   │   ├── MissingDefaultLanguage.php, NotSupported.php
│   │   ├── TooLong.php                          # too_long, counted in bytes
│   │   └── TranslatedTextRuleSet.php            # rules of a {vi, en} field
│   ├── Services/
│   │   ├── DemoFixture.php                      # reads contracts/fixtures/demo-shop.json for the seeders
│   │   ├── CheckConstraint.php                  # CHECK constraints for migrations
│   │   ├── UniqueFieldGuard.php                 # lost race on a unique column → already_taken
│   │   ├── ProblemDetailRenderer.php            # every error as RFC 9457 problem+json
│   │   ├── FieldError.php                       # one item of a problem's "errors"
│   │   ├── CursorPaginator.php                  # one page of a ListQuery, keyset pagination
│   │   ├── CursorPage.php, CursorTokenCodec.php
│   │   ├── ListQuery.php, ListFilterField.php, SortTerm.php, FilterCondition.php
│   │   ├── TranslatedText.php                   # sorts and searches {vi, en} columns by language
│   │   ├── IncludeParameter.php                 # reads "include" for lists and details
│   │   └── HealthCheck.php, HealthCheckRunner.php, DatabaseHealthCheck.php
│   ├── Http/
│   │   ├── Controllers/
│   │   │   ├── BaseController.php               # parent of every controller
│   │   │   ├── HealthCheckController.php        # GET /v1/health
│   │   │   └── LanguageController.php           # GET /v1/languages
│   │   ├── Requests/
│   │   │   ├── BaseRequest.php                  # parent of every form request
│   │   │   ├── ListRequest.php                  # parent of every List…Request
│   │   │   └── DetailRequest.php                # parent of detail requests that accept "include"
│   │   ├── Resources/BaseResource.php           # parent of every API resource
│   │   └── Middleware/                          # global, in bootstrap/app.php
│   │       ├── AssignTraceId.php                # trace_id for logs and 500 answers
│   │       ├── SetRequestLanguage.php           # Accept-Language → locale, with fallback
│   │       ├── RejectMalformedJson.php          # 400 bad_request instead of an empty body
│   │       └── HandleIdempotencyKey.php         # "idempotency" on a route: a repeated request runs once
│   ├── Jobs/BaseJob.php                         # retries, timeout, logs the last failure
│   ├── Events/BaseEvent.php                     # added with the first event
│   ├── Listeners/BaseListener.php               # added with the first queued listener
│   └── Providers/
│       ├── AppServiceProvider.php               # registers the app-wide health checks
│       └── BaseServiceProvider.php              # parent of every module's service provider
├── bootstrap/
│   ├── app.php                                  # loads routes/api.php under /v1
│   └── providers.php                            # AppServiceProvider, then each module's provider
├── composer.json                                # autoload: "App\\": "app/", "Modules\\": "modules/"
├── phpunit.xml                                  # test suites: tests/, modules/*/Tests/
├── config/
├── database/seeders/DatabaseSeeder.php          # calls each module's seeders
├── routes/api.php                               # app-wide /v1 routes: /v1/health, /v1/languages
├── tests/Feature/, tests/Unit/                  # tests of app/, in the same folders (see Tests below)
│
└── modules/                                     # business modules, namespace Modules\
    ├── UserAccount/
    │   ├── Actions/
    │   │   ├── RegisterCustomer.php             # creates the account, always as a customer
    │   │   ├── UpdateProfile.php                # changes the own account
    │   │   ├── VerifyCredentials.php            # username or email, and password → account, or 401
    │   │   └── IssueAccessToken.php             # signs in: a token for all three backends
    │   ├── Enums/RoleCode.php                   # customer, admin
    │   ├── Exceptions/InvalidCredentialsException.php
    │   ├── Models/
    │   │   ├── UserAccount.php                  # the auth model (config/auth.php), table users
    │   │   └── AccountRole.php                  # table roles; an account has any number of them
    │   ├── Http/
    │   │   ├── Middleware/EnsureAdminSession.php # admin, used by other modules
    │   │   ├── Controllers/AuthSessionController.php, ProfileController.php
    │   │   ├── Requests/BaseProfileRequest.php, RegisterCustomerRequest.php, LoginUserRequest.php, UpdateProfileRequest.php
    │   │   └── Resources/UserAccountResource.php, AccessTokenResource.php
    │   ├── Database/
    │   │   ├── Migrations/                      # personal_access_tokens, roles; users is in database/migrations
    │   │   ├── Factories/UserAccountFactory.php
    │   │   └── Seeders/UserAccountSeeder.php
    │   ├── Providers/UserAccountServiceProvider.php
    │   ├── Routes/api_v1.php                    # /v1/auth/*, /v1/me
    │   └── Tests/Feature/, Tests/Unit/
    │
    ├── ProductCatalog/
    │   ├── Actions/
    │   │   ├── SaveProductCategory.php          # keeps categories one level deep
    │   │   ├── DeleteProductCategory.php        # refuses while products or child categories use it
    │   │   ├── SaveProductItem.php, SaveProductListing.php, RemoveProductListing.php
    │   │   └── ReserveItemStock.php, RestoreItemStock.php  # used by OrderProcessing
    │   ├── Exceptions/CategoryInUseException.php, ItemShortageException.php
    │   ├── Models/ProductCategory.php           # table categories
    │   │   └── ProductItem.php                  # table products; what is the same in every market; queryOffered() is what shoppers see
    │   │   └── ProductListing.php               # table product_listings: name and price in one market
    │   ├── Http/
    │   │   ├── Controllers/ProductCategoryController.php, ProductItemController.php,
    │   │   │               AdminProductCategoryController.php, AdminProductItemController.php
    │   │   ├── Requests/ListProductItemRequest.php, CreateProductItemRequest.php, …
    │   │   └── Resources/ProductCategoryResource.php, ProductItemResource.php, AdminProductItemResource.php
    │   ├── Database/
    │   │   ├── Migrations/
    │   │   ├── Factories/ProductCategoryFactory.php, ProductItemFactory.php
    │   │   └── Seeders/ProductCatalogSeeder.php
    │   ├── Providers/ProductCatalogServiceProvider.php
    │   ├── Routes/api_v1.php                    # /v1/categories, /v1/products, /v1/admin/categories, /v1/admin/products
    │   └── Tests/Feature/, Tests/Unit/
    │
    ├── ShoppingCart/
    │   ├── Actions/AddCartItem.php, ChangeCartItemQuantity.php, RemoveCartItem.php, EmptyCart.php,
    │   │           CheckOutCart.php            # hands the items to PlaceOrder
    │   ├── Services/CartLock.php                # one change of a cart at a time
    │   ├── Models/CustomerCart.php, CartItem.php  # tables carts, cart_items
    │   ├── Http/
    │   │   ├── Controllers/CustomerCartController.php
    │   │   ├── Requests/AddCartItemRequest.php, ChangeCartItemRequest.php
    │   │   └── Resources/CustomerCartResource.php, CartItemResource.php
    │   ├── Database/Migrations/
    │   ├── Providers/ShoppingCartServiceProvider.php
    │   ├── Routes/api_v1.php                    # /v1/me/cart
    │   └── Tests/Feature/, Tests/Unit/
    │
    └── OrderProcessing/
        ├── Actions/
        │   ├── PlaceOrder.php                   # one transaction: stock, order, cart
        │   ├── PayOrder.php
        │   ├── CancelOrder.php                  # restores stock
        │   └── ShipOrder.php, DeliverOrder.php
        ├── Jobs/CancelUnpaidOrders.php          # scheduled; calls CancelOrder
        ├── Services/
        │   ├── OrderStatusTransition.php        # the only place status rules live
        │   ├── OrderCodeGenerator.php           # ORD-YYMM-NNNN
        │   └── FakePaymentGateway.php
        ├── Exceptions/InvalidOrderStateException.php, PaymentFailedException.php
        ├── Enums/OrderStatus.php, CancelSource.php, PaymentMethod.php, PaymentOutcome.php
        ├── Models/SalesOrder.php, OrderLineItem.php
        ├── Http/
        │   ├── Controllers/CustomerOrderController.php, AdminOrderController.php
        │   ├── Requests/PlaceOrderRequest.php, PayOrderRequest.php, ListSalesOrderRequest.php, …
        │   └── Resources/SalesOrderResource.php, OrderLineItemResource.php, CustomerSummaryResource.php
        ├── Database/
        │   ├── Migrations/
        │   ├── Factories/SalesOrderFactory.php
        │   └── Seeders/SalesOrderSeeder.php
        ├── Providers/OrderProcessingServiceProvider.php
        ├── Routes/api_v1.php                    # /v1/me/orders, /v1/admin/orders
        └── Tests/Feature/, Tests/Unit/
```

## What goes in each folder

Inside a module, folders copy Laravel's own `app/` layout, so anyone who knows Laravel knows where to look. The module root holds only folders.

| Folder | Holds | Name form |
|---|---|---|
| `Actions/` | One business operation that changes data, one per class | Command: `PlaceOrder` |
| `Jobs/` | Background or scheduled work | Command: `CancelUnpaidOrders` |
| `Events/` | Something that happened | Past tense: `OrderShipped` |
| `Listeners/` | Reaction to an event | Command: `SendOrderConfirmation` |
| `Services/` | Helpers that Actions and Jobs use; a module's controllers never call its Services (the shared ones in `app/Services` are the exception) | Noun: `OrderStatusTransition` |
| `Exceptions/` | Business errors, each mapped to an error `code` | `…Exception` |
| `Enums/` | Backed enums for status and type values | Noun: `OrderStatus` |
| `Models/` | Eloquent models | Noun: `SalesOrder` |
| `Policies/` | Who may do what with a model, when `admin` and queries limited to the user's own rows are not enough (none yet) | `…Policy` |
| `Http/Controllers/` | Thin: validate, authorize, call one Action or read, return a Resource | `…Controller` |
| `Http/Requests/` | Validation; `List…Request` also defines the allowed `sort`, `filter` and `include` fields | `…Request` |
| `Http/Resources/` | The JSON shape; translates table names to contract names | `…Resource` |
| `Http/Middleware/` | Request filters | Command: `EnsureAdminSession` |
| `Database/` | `Migrations/`, `Factories/`, `Seeders/` for this module's tables | |
| `Providers/` | The module's service provider: loads routes and migrations, registers policies and middleware | `…ServiceProvider` |
| `Routes/` | `api_v1.php`, registered under the `/v1` prefix | |
| `Tests/` | `Feature/` (tests that boot Laravel) and `Unit/` (plain PHP), each mirroring the module's folders | `…Test` |

### Class name suffixes

- **No suffix** for our own patterns: Actions, Jobs, Events, Listeners, Services. The folder says what the class is, and the form of the name tells them apart (command, past tense, noun). Operation names then match across the three backends: `PlaceOrder` in PHP and Go, `place_order` in Rust.
- **Keep the suffix** where Laravel or PHP expects it: `Controller`, `Request`, `Resource`, `Policy`, `Factory`, `Seeder`, `ServiceProvider`, `Exception`, `Test`. This also keeps `PlaceOrderRequest` apart from the `PlaceOrder` action.
- An Action has one public method, `execute()`: `$placeOrder->execute($customerCart)`.
- Methods may be a single verb, because the class name gives the context (`OrderCodeGenerator::generate()`). Prefer a descriptive name when the verb alone could mean several things. See the `naming-conventions` skill.

## Tests

A test file sits in the same relative folder as the code it tests, with `Test` added to the name:

| Code | Its test |
|---|---|
| `app/Http/Controllers/HealthCheckController.php` | `tests/Feature/Http/Controllers/HealthCheckControllerTest.php` |
| `app/Models/BaseModel.php` | `tests/Feature/Models/BaseModelTest.php` |
| `modules/OrderProcessing/Jobs/CancelUnpaidOrders.php` | `modules/OrderProcessing/Tests/Feature/Jobs/CancelUnpaidOrdersTest.php` |
| `modules/OrderProcessing/Services/OrderCodeGenerator.php` | `modules/OrderProcessing/Tests/Feature/Services/OrderCodeGeneratorTest.php` |

- `Feature/` holds tests that boot Laravel (HTTP calls, database, config, translations); `Unit/` holds plain PHP tests. One class may have a test in each.
- Only tests of code with no class of its own sit at the root of a suite: `tests/Unit/ArchitectureTest.php` (rules for the whole code base), `tests/Feature/ApiRoutingTest.php` (routing in `bootstrap/app.php`) and `tests/Feature/DatabaseSeederTest.php` (`database/seeders`). A new one is added to the list in `ArchitectureTest.php`.
- `ArchitectureTest.php` fails when a `…Test.php` file has no matching source file, so a test cannot drift away from its class.

## Base classes

A base class is a place to change framework behaviour once for every class of a kind. We use one where every class of that kind extends a framework class and should share the same defaults. Every base class lives in `app/` (namespace `App\`), is `abstract`, and stays thin: framework overrides and defaults only, never business logic or helper methods. Only one level: `ProductItem extends BaseModel extends Model`, nothing in between.

| Kind | Base class | Extends | What it holds |
|---|---|---|---|
| Models | `BaseModel` | `Model` | UUID v7 primary keys (`HasUuids`); dates serialized as RFC 3339 UTC with `Z`. `UserAccount` extends it too and adds Laravel's auth traits and interfaces itself. |
| Controllers | `BaseController` | — | `AuthorizesRequests`, so `$this->authorize()` works. Replaces the skeleton's empty `app/Http/Controllers/Controller`. |
| Form requests | `BaseRequest` | `FormRequest` | `authorize()` returns `true`, because access is checked outside: `admin` on admin routes, and queries limited to the user's own rows. Validation errors become `422` problem details. |
| List requests | `ListRequest` | `BaseRequest` | Shared `limit`, `cursor`, `sort`, `filter`, `q`, `include`, `include_total` rules, answered with `400 bad_request`; each `List…Request` declares only its allowed fields. |
| Detail requests | `DetailRequest` | `BaseRequest` | `include` for detail endpoints, answered with `400 bad_request`; each subclass declares its relations. |
| API resources | `BaseResource` | `JsonResource` | No `{"data": …}` wrapper, as the contract requires. |
| Module service providers | `BaseServiceProvider` | `ServiceProvider` | Loads the module's `Routes/api_v1.php` under `/v1` and its `Database/Migrations`; registers the health checks it lists. |
| Business exceptions | `BaseException` | `RuntimeException` | The error `code` and HTTP status, rendered as problem details. |
| Jobs | `BaseJob` | — | Queue defaults: `ShouldQueue`, `Queueable`, tries, backoff, timeout, logging in `failed()`. Added with the first job. |
| Queued listeners | `BaseListener` | — | Same queue defaults as `BaseJob`. Added with the first queued listener. |
| Events | `BaseEvent` | — | `ShouldDispatchAfterCommit`, so listeners run only after the transaction that fired the event has committed. Added with the first event. |

**No base class** for:
- **Actions:** plain `final` classes with an `execute()` method. They extend no framework class, so there is nothing to override, and each one takes different arguments. Transactions are explicit inside the Action that needs one.
- **Services, Middleware, Policies, Enums:** nothing shared. PHP enums cannot extend classes.
- **Factories, Seeders, Tests:** they already extend Laravel's own classes.

Pest architecture tests (`tests/Unit/ArchitectureTest.php`) enforce the shape: Actions are `final`, have `execute()` and extend nothing; module models, controllers, form requests, resources, exceptions and service providers extend their base class; and controllers do not call a module's business Services. Shared code in `app/` uses strict types, and its controllers extend `BaseController` too.

## Request flow

```
Route (auth:sanctum or admin) → Controller → FormRequest (validate) → Action → Model → Resource
```

Reads skip the Action: `Controller → List…Request → query → Resource`.

## Actions, Services and Jobs

- **Action**: *what* happens, the business rules. It runs immediately and returns a result. Create one only when the operation
  - changes data under a business rule beyond plain validation (stock, status, uniqueness across rows), or
  - is called from more than one place, or
  - is needed by another module.

  Plain saves and all reads stay in the controller. Move the code into an Action when it gains a rule or a second caller.
- **Service**: a helper that Actions use (status rules, code generation, a payment gateway). Controllers do not call a module's Services; they go through an Action. The shared services in `app/Services` (health checks, `CursorPaginator`, `TranslatedText`) are infrastructure and may be used anywhere.
- **Job**: *when and how* work runs in the background (queue, retries, timeout). A Job that repeats an operation that also runs immediately calls the Action, for example `CancelUnpaidOrders` calls `CancelOrder`. Work that only ever runs in the background, from one place, can live in the Job itself.

## Rules between modules

1. **Dependencies go one way, with no cycles:**
   ```
   app (shared)  ←  UserAccount  ←  ProductCatalog  ←  ShoppingCart  ←  OrderProcessing
   ```
2. **Only the owning module writes to its tables.** Other modules may read its models and use foreign keys to its tables, but they change its data only by calling its Actions (OrderProcessing calls `ReserveItemStock`; it never updates `product_items` itself).
3. **Shared code in `app/` stays small and has no business meaning, and it never imports a module.** Code about products, users or orders goes in its own module, even when two modules need it.
4. **Each module registers itself** through its service provider. Removing a module means removing its folder and its line in `bootstrap/providers.php`.
5. **Pest architecture tests enforce rule 1**, so a wrong import fails CI:
   ```php
   arch('catalog does not depend on orders')
       ->expect('Modules\ProductCatalog')
       ->not->toUse('Modules\OrderProcessing');
   ```
6. **No modules package.** Plain PSR-4 autoloading and one service provider per module are enough, and they map directly to Go packages and Rust modules with the same names.

## Table and API names

Table names come from `contracts/database.md`, because the three backends share the tables. Model names follow the naming rule, so a model names its table: `UserAccount` is stored in `users`. The API uses the names in `contracts/openapi.yaml`. Requests and Resources translate between them, so model names never reach the clients.
