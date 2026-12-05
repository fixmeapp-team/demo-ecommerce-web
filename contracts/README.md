# API contract

`openapi.yaml` is the single source of truth for the shop API. `backend-php`, `backend-rust` and `backend-go` all implement exactly these endpoints, with the same requests, responses and errors, so the web app works with any of them.

## Rules

- Names and formats follow [`api-naming.md`](https://github.com/fixmeapp-team/fmavn-contracts/blob/main/docs/conventions/api-naming.md) in `fmavn-contracts`: `/v1` paths, `snake_case` fields, RFC 9457 errors with a stable `code`, cursor lists.
- The contract changes first. A pull request that changes an endpoint updates `openapi.yaml` and `CHANGELOG.md` before, or together with, the backend code.
- Within `/v1`, only additive changes: new endpoints, new optional fields, new enum values.

## Health checks

| Endpoint | Question it answers | Used by |
|---|---|---|
| `GET /up` | Is the process running? (liveness) | Restarting a stuck container |
| `GET /v1/health` | Can it serve requests right now? (readiness) | Docker health checks, CI waiting for a backend, monitoring |

`/up` is built into Laravel, Laravel for Rust and Laravel for Go. Only its status code is part of the contract; each framework returns its own HTML page. `/v1/health` returns JSON that is identical in all three backends. It is the only endpoint besides `/up` that needs no authentication.

## Linting

The contract is checked with [Spectral](https://github.com/stoplightio/spectral) and the rules in `.spectral.yaml`: the standard OpenAPI rules plus snake_case field names, the `/v1` path prefix, and problem details for every error response.

```sh
cd dev-docker && make lint-contract
```

## Decisions

| Decision | Status |
|---|---|
| Money: VND only, or several currencies | Open, see epic #2 |
| Text in `vi` and `en` | Assumed, see epic #2 |
| Order code format `ORD-YYMM-NNNN` | Assumed, see epic #2 |
| Liveness at `/up`, readiness at `/v1/health` | Decided, epic #15 |
