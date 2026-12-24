# Web app

The storefront and admin dashboard of the demo shop: React, TypeScript and Vite, client only.

## Run it

From the repository root. Node.js is not needed on your machine.

```bash
./dev up php web    # http://localhost:5173, calling backend-php
```

| Command | Does |
|---|---|
| `./dev test web` | Tests |
| `./dev lint web` | Formatting (Prettier), lint (Oxlint) and types |
| `./dev npm run format` | Fixes formatting |
| `./dev npm run test:watch` | Tests, again after every change |
| `./dev npm run generate:api` | Makes the API types again. Run it after every change to `contracts/openapi.yaml`; CI checks it. |
| `./dev build-web` | Production build in `web/dist` |
| `./dev npm install <package>` | Adds a library |

After pulling changes to `package.json`, run `./dev install web`.

## Settings

| Setting in `dev-docker/.env` | Default | |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8001` | The backend: 8001 PHP, 8002 Rust, 8003 Go |
| `WEB_PORT` | `5173` | The backends allow this address to call them |

Run `./dev up web` after changing them. A missing or wrong `VITE_API_URL` is shown on the page.

## Code

[`docs/architecture/web-structure.md`](../docs/architecture/web-structure.md) explains the folders, names and rules.
