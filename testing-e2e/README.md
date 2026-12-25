# End-to-end tests

They play the main journeys in a real browser against a real backend: buying in both markets, on a desktop and at 360 px, a declined payment, canceling, delivery, the admin catalog and the last unit in stock.

## Run them

```bash
./dev up php
./dev fresh          # deletes the data and loads the demo shop; only needed once
./dev e2e php        # or rust, go
```

1. The suite builds and serves both apps itself, so `./dev up web` is not needed.
2. Arguments after the backend go to Playwright: `./dev e2e php buying` runs one file, `./dev e2e php --project phone` one screen size.
3. The report is in `testing-e2e/report`. Open its `index.html`. A failed test has a screenshot and a trace there; open a trace with `npx playwright show-trace` or at [trace.playwright.dev](https://trace.playwright.dev).
4. The first run installs the packages. After pulling changes to a `package.json`, run `./dev install web`.
5. Only Chromium is used. Check Firefox and Safari by hand before a release.

## Add a test

Write it in `testing-e2e/tests`:

1. Import `test` and `expect` from `../support/shop-test.ts`.
2. Prepare your own products, customers and orders with `shopApi`. Tests run side by side, so never change the demo data. Products are deleted after the test.
3. `openAdmin` opens the admin app, already signed in. All tests share one session: never sign it out.
4. Find things by their role and by the interface's `texts`, never by CSS classes.

## How it is built

[Playwright](https://playwright.dev) with TypeScript, and [axe-core](https://github.com/dequelabs/axe-core) for accessibility.

| Folder | Holds |
|---|---|
| `tests/` | The journeys |
| `support/` | Helpers: the API, sign-in, page steps, settings |

1. The tests read the interface texts and the API types from `web/src`, so a changed label does not break them.
2. The version of `@playwright/test` must be the one of the image in `dev-docker/compose.yaml`, which has the browsers.
3. `./dev lint web` checks this folder too.
