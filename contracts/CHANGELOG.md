# Changelog

All changes to `openapi.yaml`. Within `/v1`, only additive changes are allowed.

## Unreleased

### Added
- `GET /up`: liveness check (#16).
- `GET /v1/health`: readiness check with the `database` check (#16).
- Shared schemas: `ProblemDetail`, `FieldError`, `HealthReport`, `HealthCheck`, `HealthStatus`.
- `NoStore` header: `Cache-Control` must include `no-store`; other directives may follow.
