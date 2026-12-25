# Demo e-commerce

A small online shop built three times, with one API and one database: the same REST API is implemented in **PHP (Laravel)**, **Rust (Laravel for Rust)** and **Go (Laravel for Go)**, behind one **React** web app. The backends share one **MySQL 8.4** database, so you can switch the web app from one backend to another and keep the same data, accounts and sign-in tokens.

| Part | Folder | Stack | Status |
|---|---|---|---|
| API contract | [`contracts/`](contracts/) | OpenAPI 3.1 + database schema | Written |
| PHP backend (reference) | [`backend-php/`](backend-php/) | Laravel 13, PHP 8.4 | Every v1 endpoint |
| Rust backend | [`backend-rust/`](backend-rust/) | Laravel for Rust (beta) | Not started |
| Go backend | [`backend-go/`](backend-go/) | Laravel for Go (beta) | Not started |
| Web app | [`web/`](web/) | React + Vite | Works |
| Dev environment | [`dev-docker/`](dev-docker/) | Docker Compose + MySQL 8.4 | Ready |

## Requirements

You only need:

- **Docker** with the **Compose plugin** (`docker compose version` should work). Docker Desktop includes it. On Linux, install `docker-ce` and `docker-compose-plugin`.
- **Git** and **Bash**. On Windows, use WSL 2 and clone the repository inside WSL.

You do not need PHP, Composer, Rust, Go, Node.js or MySQL on your machine. Everything runs in containers.

## Set up

```bash
git clone https://github.com/fixmeapp-team/demo-ecommerce-web.git
cd demo-ecommerce-web
./dev build php        # build the PHP image (first time: a few minutes)
./dev up php           # start MySQL and the PHP backend
./dev fresh            # create the tables and load the demo shop (deletes existing data)
```

On its first start the PHP backend runs `composer install` and creates `backend-php/.env` with an app key. Check that it works:

```bash
curl http://localhost:8001/v1/health
# {"status":"ok","checks":[{"name":"database","status":"ok"}]}
```

The demo shop has an admin and three customers; their passwords are in [`backend-php/README.md`](backend-php/README.md#demo-data).

The first `./dev` command also creates `dev-docker/.env` from [`dev-docker/.env.example`](dev-docker/.env.example). Edit that file to change ports, versions or database settings.

To start every service at once, build all images and run `./dev up`. Projects that have not been scaffolded yet stay idle and print a hint. Create one with `./dev new rust`, `./dev new go` or `./dev new web` (interactive).

## Run

Every action goes through **`./dev`** at the repository root. It works from any folder in the repository (for example `../dev ps` from `contracts/`). Run `./dev help` for the full list.

Services are named `php`, `rust`, `go`, `web` and `db`. A command that takes services acts on all of them when none is given.

### Services

```bash
./dev up                     # start everything
./dev up php web             # start some services (the database starts with any backend)
./dev down                   # stop everything
./dev down web               # stop one service
./dev restart php
./dev ps                     # what is running
./dev health                 # health of every service and each backend's /v1/health
./dev logs php               # follow logs
./dev shell php              # shell inside a container
./dev db                     # MySQL console on the shared database
```

| Service | URL |
|---|---|
| PHP backend | http://localhost:8001 |
| Rust backend | http://localhost:8002 |
| Go backend | http://localhost:8003 |
| Shop | http://localhost:5173 |
| Admin app | http://localhost:5174 |
| MySQL | `localhost:3306`, database `demo_ecommerce`, user `demo` / `demo` |

The shop and the admin app are two pages of the same project, `web/`. The admin app signs in with a password and a code (`backend-php/README.md`, "Demo data").

Both call the backend set in `VITE_API_URL` in `dev-docker/.env` (default: PHP on port 8001).

### Packages

Each package manager runs in its own container, with any arguments:

```bash
./dev composer require vendor/package    # Composer, in backend-php
./dev artisan route:list                 # php artisan, in backend-php
./dev cargo add serde                    # Cargo, in backend-rust
./dev go get example.com/pkg             # Go, in backend-go
./dev npm install react-router           # npm, in web

./dev install                            # install dependencies of every project
./dev update php                         # composer update (rust: cargo update, go: go get -u, web: npm update)
```

### Database

All three backends use the same MySQL database, and any of them can run the migrations.

```bash
./dev migrate                # run the migrations with backend-php (default)
./dev migrate go             # or with another backend
./dev seed                   # load the demo data
./dev fresh                  # drop every table, migrate again and seed
```

### Tests, linters and builds

```bash
./dev test                   # tests of every scaffolded project
./dev test php               # Pest (in-memory SQLite, never the shared database)
./dev lint php               # Pint and Larastan
./dev lint-contract          # Spectral on contracts/openapi.yaml
./dev contract-test php      # check a running backend against the contract (testing-contract/README.md)
./dev e2e php                # test the web app in a browser against a running backend (testing-e2e/README.md)
./dev build-web              # production builds of the shop and the admin app (web/dist)
```

## How the project fits together

- **The contract comes first.** [`contracts/openapi.yaml`](contracts/openapi.yaml) defines every endpoint, field and error. [`contracts/database.md`](contracts/database.md) defines every table and migration. All three backends implement exactly these, and a change updates the contract before the code. See [`contracts/README.md`](contracts/README.md).
- **`backend-php` is the reference implementation.** Its structure is described in [`docs/architecture/backend-php-structure.md`](docs/architecture/backend-php-structure.md).
- **The contract tests** in [`testing-contract/`](testing-contract/README.md) call a backend over HTTP and check every answer against the contract, whichever backend it is.
- **The end-to-end tests** in [`testing-e2e/`](testing-e2e/README.md) use the shop and the admin app in a real browser, with a real backend.
- **Two markets**, Vietnam and International, each with its own language, currency, prices and carts. [`docs/architecture/markets.md`](docs/architecture/markets.md) explains the rules and how to add another.
- **The dev environment** is described in [`dev-docker/README.md`](dev-docker/README.md).

```
contracts/         API contract (OpenAPI), database contract and demo data
backend-php/       Laravel (PHP) backend
backend-rust/      Laravel for Rust backend
backend-go/        Laravel for Go backend
web/               React web app
testing-contract/  one test suite for all three backends, over HTTP
testing-e2e/       tests of the shop and the admin app in a browser
dev-docker/        Docker Compose setup used by ./dev
docs/              architecture notes
dev                the script for every development action
```

## Troubleshooting

| Problem | Fix |
|---|---|
| `the Docker Compose plugin is missing` | Install Docker Desktop, or the `docker-compose-plugin` package on Linux. |
| `port is already allocated` | Change `PHP_PORT`, `MYSQL_PORT`, `WEB_PORT`, … in `dev-docker/.env`. |
| Access denied for user, or unknown database | `dev-docker/.env` from an older checkout still has PostgreSQL values. Copy the `DB_*` lines from `.env.example`. If you change `DB_DATABASE`, `DB_USERNAME` or `DB_PASSWORD` after the first start, remove the MySQL volume so it is created again: `./dev down`, then `docker volume rm demo-ecommerce_mysql-data` (this deletes the local data). |
| Files created by containers belong to root | Run `./dev` as your normal user. It passes your user and group ids to the containers. |
| `… has no project yet` | Scaffold it first: `./dev new php`, `rust`, `go` or `web`. |

## Contributing

1. Find or create an issue for the change.
2. Create a branch, make the change, and add tests where you can (`./dev test`, `./dev lint`).
3. Use commit messages and pull request titles like `[#27] feature(project): add the ./dev script`. The format is described in [`.claude/skills/git-conventions/SKILL.md`](.claude/skills/git-conventions/SKILL.md).
4. Open a pull request using the template in [`.github/pull_request_template.md`](.github/pull_request_template.md).
5. A pull request into `main` merges after **one of the repository owners approves it** (listed in [`.github/CODEOWNERS`](.github/CODEOWNERS)) and every conversation is resolved. The owners can also merge without an approval.

## License

[MIT](LICENSE). Anyone may use, copy, modify, merge, publish, distribute, sublicense and sell copies of this project, as long as the copyright and license notice stay with it. The software comes without warranty.
