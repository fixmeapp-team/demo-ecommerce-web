# dev-docker

All development runs in Docker. You need Docker with the Compose plugin. You don't need PHP, Rust, Go, Node.js or MySQL installed on your machine.

Every action goes through **`./dev`** at the repository root. It works from any folder in the repository; run `./dev help` for the full list. The `make` targets in this folder still work and call `./dev`.

## Services

| Service        | Folder          | Stack                         | URL                   |
|----------------|-----------------|-------------------------------|-----------------------|
| `backend-php`  | `backend-php/`  | Laravel (PHP 8.4)             | http://localhost:8001 |
| `backend-rust` | `backend-rust/` | Laravel for Rust (Rust 1.99+) | http://localhost:8002 |
| `backend-go`   | `backend-go/`   | Laravel for Go (Go 1.27+)     | http://localhost:8003 |
| `web`          | `web/`          | React + Vite (client only)    | http://localhost:5173 |
| `mysql`        | -               | MySQL 8.4                     | localhost:3306        |

The three backends expose identical API endpoints and share one database, `demo_ecommerce` by default (set `DB_DATABASE` in `.env` to change it), so any of them can run the migrations and they all see the same data (see `contracts/database.md`). To point the web app at a different backend, change `VITE_API_URL` in `.env`.

## First run

```sh
./dev build                                 # build the images
./dev new php                               # scaffold a project (also rust, go, web; interactive prompts)
./dev up                                    # start everything
./dev migrate                               # create the tables in the shared database
```

## Daily use

```sh
./dev up                                    # start everything
./dev up php                                # start one backend (and the database it needs)
./dev down / ./dev down web / ./dev ps
./dev health                                # health of every service, and each backend's /v1/health
./dev logs rust                             # follow one service's logs
./dev shell go                              # shell inside a container
./dev db                                    # MySQL console on the shared database
```

Packages and builds run in the right container:

```sh
./dev composer require vendor/package       # Composer in backend-php
./dev artisan route:list                    # php artisan in backend-php
./dev cargo add serde                       # Cargo in backend-rust
./dev go get example.com/pkg                # Go in backend-go
./dev npm install react-router              # npm in web
./dev install / ./dev update [php|rust|go|web]   # install or update dependencies
./dev test / ./dev lint [php|rust|go|web]        # tests and linters
./dev build-web                             # production build of the web app (web/dist)
./dev contract-test php                     # check a running backend against the contract (contract-tests/)
```

Services are named `php`, `rust`, `go`, `web` and `db` on the command line. A command that takes services acts on all of them when none is given; `install`, `update`, `test` and `lint` skip projects that have not been scaffolded yet.

Containers run as your host user (`HOST_UID`/`HOST_GID`), so files they create in the repo belong to you. Until a project has been scaffolded, its container stays idle and prints a hint.

## Health checks

Docker reports a backend as `healthy` only when its readiness endpoint `GET /v1/health` answers `200` (see `contracts/README.md`). It checks every 10 seconds and turns `unhealthy` after 5 failures in a row, about a minute after, for example, MySQL stops. The first start gets 2 minutes for `composer install`.

| Service | Health check |
|---|---|
| `mysql` | `mysqladmin ping` over TCP |
| `backend-php` | `GET /v1/health` |
| `backend-rust`, `backend-go` | Not yet: added with their own health epics |

A backend that has not been scaffolded yet shows `unhealthy`; that is expected. Other services can wait for a healthy backend with `depends_on: backend-php: condition: service_healthy`.
