# dev-docker

All development runs in Docker. You need Docker with the Compose plugin. You don't need PHP, Rust, Go, Node.js or MySQL installed on your machine.

Every action goes through **`./dev`** at the repository root. It works from any folder in the repository; run `./dev help` for the full list. The `make` targets in this folder still work and call `./dev`.

## Services

| Service        | Folder          | Stack                         | URL                   |
|----------------|-----------------|-------------------------------|-----------------------|
| `backend-php`  | `backend-php/`  | Laravel (PHP 8.4)             | http://localhost:8001 |
| `backend-rust` | `backend-rust/` | Laravel for Rust (Rust 1.99+) | http://localhost:8002 |
| `backend-go`   | `backend-go/`   | Laravel for Go (Go 1.27+)     | http://localhost:8003 |
| `web`          | `web/`          | React + Vite (client only)    | shop http://localhost:5173, admin app http://localhost:5174 |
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
./dev build-web                             # production builds of the shop and the admin app (web/dist)
./dev contract-test php                     # check a running backend against the contract (testing-contract/)
```

Services are named `php`, `rust`, `go`, `web` and `db` on the command line. A command that takes services acts on all of them when none is given; `install`, `update`, `test` and `lint` skip projects that have not been scaffolded yet.

Containers run as your host user (`HOST_UID`/`HOST_GID`), so files they create in the repo belong to you. Until a project has been scaffolded, its container stays idle and prints a hint.

## Limit the admin API to a network

`ADMIN_ALLOWED_NETWORKS` lists the IP addresses and ranges that reach `/v1/admin`, IPv4 or IPv6, separated by commas. Everyone else gets `404 not_found`, before the sign-in is checked. The shop works from everywhere.

```sh
ADMIN_ALLOWED_NETWORKS=203.0.113.7,10.0.0.0/8,2001:db8::/32
```

1. Empty means no limit, which is fine for local use. With `APP_ENV=production` the backend does not start then: set the list, or write `any` to leave the admin API open to everyone.
2. A wrong value, such as `10.0.0.0/99`, stops the backend at the start. The log names the value: `./dev logs backend-php`.
3. Behind a load balancer every request comes from its address. List it in `TRUSTED_PROXIES`, in the same format, so that its `X-Forwarded-For` header counts. From anyone else the header is ignored.
4. In Docker, requests from your computer come from the network's gateway, such as `172.18.0.1`, not from `127.0.0.1`.

**Locked yourself out?** It is a server setting on purpose: nobody can lock everybody out from the admin app. Correct or empty the value in `.env`, then run `./dev up` again. Sessions keep running.

## Health checks

Docker reports a backend as `healthy` only when its readiness endpoint `GET /v1/health` answers `200` (see `contracts/README.md`). It checks every 10 seconds and turns `unhealthy` after 5 failures in a row, about a minute after, for example, MySQL stops. The first start gets 2 minutes for `composer install`.

| Service | Health check |
|---|---|
| `mysql` | `mysqladmin ping` over TCP |
| `backend-php` | `GET /v1/health` |
| `backend-rust`, `backend-go` | Not yet: added with their own health epics |

A backend that has not been scaffolded yet shows `unhealthy`; that is expected. Other services can wait for a healthy backend with `depends_on: backend-php: condition: service_healthy`.
