# Web app

The shop and the admin app of the demo shop: React, TypeScript and Vite, client only. They share this project, but are built, served and opened as two apps.

## Run it

From the repository root. Node.js is not needed on your machine.

```bash
./dev up php web    # the shop on http://localhost:5173, the admin app on http://localhost:5174
```

The shop opens in the market of your browser's language: `/vn` in Vietnamese and đồng, or `/intl` in English and dollars. Switch at the top right.

Sign in to the admin app with the demo admin (`backend-php/README.md`, "Demo data"). `./dev artisan admin:show-code` prints the current code.

| Command | Does |
|---|---|
| `./dev test web` | Tests |
| `./dev lint web` | Formatting (Prettier), lint (Oxlint) and types |
| `./dev npm run format` | Fixes formatting |
| `./dev npm run test:watch` | Tests, again after every change |
| `./dev npm run generate:api` | Makes the API types again. Run it after every change to `contracts/openapi.yaml`; CI checks it. |
| `./dev build-web` | Production builds: the shop in `web/dist/shop`, the admin app in `web/dist/admin` |
| `./dev npm install <package>` | Adds a library |

After pulling changes to `package.json`, run `./dev install web`.

## End-to-end tests

They play the main journeys in a real browser against a real backend: buying in both markets, on a desktop and at 360 px, a declined payment, canceling, delivery, the admin catalog and the last unit in stock.

```bash
./dev up php
./dev fresh          # deletes the data and loads the demo shop; only needed once
./dev e2e php        # or rust, go
```

1. The suite builds and serves both apps itself, so `./dev up web` is not needed.
2. Arguments after the backend go to Playwright: `./dev e2e php buying` runs one file, `./dev e2e php --project phone` one screen size.
3. The report is in `web/e2e/report`. Open its `index.html`. A failed test has a screenshot and a trace there; open a trace with `npx playwright show-trace` or at [trace.playwright.dev](https://trace.playwright.dev).
4. Only Chromium is used. Check Firefox and Safari by hand before a release.

To add a test, write it in `web/e2e/tests`:

1. Import `test` and `expect` from `../support/shop-test.ts`.
2. Prepare your own products, customers and orders with `shopApi`. Tests run side by side, so never change the demo data. Products are deleted after the test.
3. `openAdmin` opens the admin app, already signed in. All tests share one session: never sign it out.
4. Find things by their role and by the interface's `texts`, never by CSS classes.

## Settings

| Setting in `dev-docker/.env` | Default | |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8001` | The backend: 8001 PHP, 8002 Rust, 8003 Go |
| `WEB_PORT` | `5173` | The shop. The backends allow this address to call them. |
| `ADMIN_WEB_PORT` | `5174` | The admin app. Only this address may use the admin session cookie. |

`VITE_SHOP_URL` is the address of the shop, for the link in the admin app. `compose.yaml` sets it. Without it there is no link.

Run `./dev up web` after changing them. A missing or wrong `VITE_API_URL` is shown on the page.

## Before going online

1. Serve `dist/shop` and `dist/admin` on two addresses, both over HTTPS. Send every unknown path to the `index.html` of the same app.
2. The admin app and the API must share a site, such as `admin.example.com` and `api.example.com`. Browsers do not send the session cookie otherwise.
3. Send the header `Content-Security-Policy` with every page: the rules in the page's own `<meta>` tag, and `frame-ancestors 'none'`. The tag alone cannot stop other sites from showing the page in a frame. `vite preview` sends the full header.
4. Build with the `VITE_API_URL` of the real API. The rules allow requests to that address only.

## Code

[`docs/architecture/web-structure.md`](../docs/architecture/web-structure.md) explains the folders, names and rules.
