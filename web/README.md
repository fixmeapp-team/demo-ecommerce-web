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

## End-to-end tests

They play the main journeys in a real browser against a real backend: buying, a declined payment, canceling, delivery, the admin catalog and the last unit in stock.

```bash
./dev up php
./dev fresh          # deletes the data and loads the demo shop; only needed once
./dev e2e php        # or rust, go
```

1. The suite builds and serves the web app itself, so `./dev up web` is not needed.
2. Arguments after the backend go to Playwright: `./dev e2e php buying` runs one file, `./dev e2e php --project phone` one screen size.
3. The report is in `web/e2e/report`. Open its `index.html`. A failed test has a screenshot and a trace there; open a trace with `npx playwright show-trace` or at [trace.playwright.dev](https://trace.playwright.dev).
4. Only Chromium is used. Check Firefox and Safari by hand before a release.

To add a test, write it in `web/e2e/tests`:

1. Import `test` and `expect` from `../support/shop-test.ts`.
2. Prepare your own products, customers and orders with `shopApi`. Tests run side by side, so never change the demo data. Products are deleted after the test.
3. Find things by their role and by the interface's `texts`, never by CSS classes.

## Settings

| Setting in `dev-docker/.env` | Default | |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8001` | The backend: 8001 PHP, 8002 Rust, 8003 Go |
| `WEB_PORT` | `5173` | The backends allow this address to call them |

Run `./dev up web` after changing them. A missing or wrong `VITE_API_URL` is shown on the page.

## Code

[`docs/architecture/web-structure.md`](../docs/architecture/web-structure.md) explains the folders, names and rules.
