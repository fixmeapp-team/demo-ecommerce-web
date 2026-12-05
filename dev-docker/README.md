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

The three backends expose identical API endpoints. Each one uses its own database (`ecommerce_php`, `ecommerce_rust`, `ecommerce_go`). To point the web app at a different backend, change `VITE_API_URL` in `.env`.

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
make logs s=backend-rust                    # follow one service's logs
make shell-go                               # shell inside a container, e.g. to run `laravel migrate`
make psql                                   # database console
make help                                   # list all targets
```

Containers run as your host user (`HOST_UID`/`HOST_GID`), so files they create in the repo belong to you. Until a project has been scaffolded, its container stays idle and prints a hint.
