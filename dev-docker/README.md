# dev-docker

All development runs in Docker. You need Docker with the Compose plugin and `make`. You don't need PHP, Rust, Go or Node.js installed on your machine.

## Services

| Service        | Folder          | Stack                         | URL                   |
|----------------|-----------------|-------------------------------|-----------------------|
| `backend-php`  | `backend-php/`  | Laravel (PHP 8.4)             | http://localhost:8001 |
| `backend-rust` | `backend-rust/` | Laravel for Rust (Rust 1.99+) | http://localhost:8002 |
| `backend-go`   | `backend-go/`   | Laravel for Go (Go 1.27+)     | http://localhost:8003 |
| `web`          | `web/`          | React + Vite (client only)    | http://localhost:5173 |
| `postgres`     | -               | PostgreSQL 17                 | localhost:5432        |

The three backends expose identical API endpoints and share one database, `demo_ecommerce` by default (set `DB_DATABASE` in `.env` to change it), so any of them can run the migrations and they all see the same data (see `contracts/database.md`). To point the web app at a different backend, change `VITE_API_URL` in `.env`.

## First run

```sh
cd dev-docker
make build                                  # build the images
make new-php new-rust new-go new-web        # scaffold each project (interactive prompts)
make up                                     # start everything
```

## Daily use

```sh
make up / make down / make ps
make health                                 # health of every service, and each backend's /v1/health
make logs s=backend-rust                    # follow one service's logs
make shell-go                               # shell inside a container, e.g. to run `laravel migrate`
make psql                                   # database console
make help                                   # list all targets
```

Containers run as your host user (`HOST_UID`/`HOST_GID`), so files they create in the repo belong to you. Until a project has been scaffolded, its container stays idle and prints a hint.

## Health checks

Docker reports a backend as `healthy` only when its readiness endpoint `GET /v1/health` answers `200` (see `contracts/README.md`). It checks every 10 seconds and turns `unhealthy` after 5 failures in a row, about a minute after, for example, PostgreSQL stops. The first start gets 2 minutes for `composer install`.

| Service | Health check |
|---|---|
| `postgres` | `pg_isready` |
| `backend-php` | `GET /v1/health` |
| `backend-rust`, `backend-go` | Not yet: added with their own health epics |

A backend that has not been scaffolded yet shows `unhealthy`; that is expected. Other services can wait for a healthy backend with `depends_on: backend-php: condition: service_healthy`.
