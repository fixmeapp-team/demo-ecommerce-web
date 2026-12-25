# Contract tests

One test suite for every backend. It only calls the API over HTTP and compares the answers with [`contracts/openapi.yaml`](../contracts/openapi.yaml), so it knows nothing about how a backend is built. A backend is finished when this suite passes.

## Run it

The backend must be running, with the demo data loaded:

```bash
./dev up php
./dev fresh               # deletes everything in the shared database, then loads the demo data
./dev contract-test php   # or: make contract-test target=php, in dev-docker/
```

Arguments after the backend go to pytest:

```bash
./dev contract-test php -k purchase
```

The suite creates its own customers, products and orders, and removes its products and categories at the end. Customers, orders and rows from generated requests stay, so run `./dev fresh` when you want a clean demo again. **Never run it against a shop with real data.**

## Another backend

| Target | Command |
|---|---|
| Rust or Go from `dev-docker` | `./dev contract-test rust`, `./dev contract-test go` |
| Any other address | `BASE_URL=https://shop.example.com ./dev contract-test` |

A backend that does not answer `GET /v1/health` within 5 seconds stops the run with `backend not reachable at …`. It needs:

1. The demo accounts of [`contracts/fixtures/demo-shop.json`](../contracts/fixtures/README.md).
2. More than one request at a time, or the concurrency tests prove nothing. In `dev-docker`, `PHP_WORKERS` sets this for PHP.
3. A high sign-up limit (`AUTH_REGISTER_RATE_LIMIT` for PHP). With the normal limit the suite waits, and takes much longer.

## What it checks

| File in `tests/` | Checks |
|---|---|
| `test_every_operation.py` | Every operation once, with success |
| `test_generated_requests.py` | Requests that [Schemathesis](https://schemathesis.io) makes up from the contract, valid and invalid |
| `test_purchase_flow.py` | Cart, order, payment, delivery and cancellation, with stock and the order status table |
| `test_permissions.py` | Every operation without a token, as a customer and as an admin |
| `test_error_codes.py` | Every documented `code`, and the field codes of each form |
| `test_list_conventions.py` | Paging, sorting, filters and unknown parameters on every list |
| `test_languages.py` | Vietnamese and English errors |
| `test_cross_origin.py` | The web app's address (`WEB_ORIGIN`) may read answers and errors, others may not |
| `test_admin_session.py` | The admin session: cookie attributes, foreign pages, and that tokens and sessions do not replace each other |
| `test_admin_changes.py` | One record in the change log for every changing admin operation |
| `test_concurrency.py` | The last unit, double clicks, and shipping against canceling |
| `test_database_schema.py` | The migrated database against [`contracts/database.md`](../contracts/database.md). Skipped with `BASE_URL`, where the database is out of reach |

Every answer in every test goes through `ShopContract.check_response`: status, headers, body and error `code` must be in the contract. The lists of operations and codes come from the contract too, so **a new operation or code fails the suite until it has a test**.

Generated requests are the same in every run. Try others with `FUZZ_SEED=2 ./dev contract-test php -k generated`, and more of them with `FUZZ_EXAMPLES=200`.

## Not checked

1. `internal_error` and `service_unavailable`: a healthy backend cannot be made to answer them.
2. Unknown fields in a request body, and a `PATCH` without any field. The contract forbids both (`additionalProperties: false`, `minProperties: 1`), but backends may ignore them for now.
3. HTTP methods that the contract does not use.
4. The three backends' migrations against each other. Each one is compared with `database.md` instead.
