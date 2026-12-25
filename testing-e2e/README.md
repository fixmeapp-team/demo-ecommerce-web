# End-to-end tests

They play the main journeys in a real browser against a real backend: buying in both markets, on a desktop and at 360 px, a declined payment, canceling, delivery, the admin catalog and the last unit in stock.

## Run them

```bash
./dev up php
./dev fresh          # deletes the data and loads the demo shop; only needed once
./dev e2e php        # or rust, go
```

1. The suite builds and serves both apps itself, so `./dev up web` is not needed.
2. `TEST_APP=shop ./dev e2e php` tests the shop only, `TEST_APP=admin ./dev e2e php` the admin app only.
3. Arguments after the backend go to Playwright: `./dev e2e php buying` runs one file, `./dev e2e php --project phone` one screen size.
4. The first run installs the packages. After pulling changes to a `package.json`, run `./dev install web`.
5. Most tests run in Chromium. The projects `phone-webkit` and `desktop-webkit` play buying, the markets, the admin sign-in and accessibility in WebKit, the engine of Safari. It is close to Safari, not the same: check a real iPhone, and Firefox, by hand before a release.
6. The admin sign-in needs `ADMIN_COOKIE_SECURE=false` in the backend, as `./dev` sets it: WebKit refuses secure cookies over plain HTTP.

## Reports

Every run adds a report, named by its start time:

```
testing-e2e/reports/
  2026-12-25_09-30-00/index.html
  2026-12-25_11-05-42/index.html
```

1. `./dev e2e` prints the path at the end. Open the `index.html` in a browser.
2. **By scenario**: the links at the top stay in place. A click scrolls to a scenario, a file in `tests/`. Its test cases are in tabs, each with result, steps and pictures for every screen size.
3. The `index.html` is one file. It can be sent to others without the rest of the folder.
4. **For developers**: `technical/index.html` is the report of Playwright. A failed test has a trace there, a recording of every step. If the trace does not open from the file, drop its `.zip` from `technical/data` onto [trace.playwright.dev](https://trace.playwright.dev).
5. Nothing deletes old reports. Delete the folders you no longer need.
6. Git ignores the reports: they are large, and steps and traces contain passwords and session cookies of the demo shop.
7. On GitHub, each run of the workflow `e2e` keeps its report for 7 days, as the artifact `e2e-report`.

## Add a test

Write it in `testing-e2e/tests/shop` or `testing-e2e/tests/admin`, whichever app it is about:

1. Import `test` and `expect` from `../../support/shop-test.ts`.
2. Prepare your own products, customers and orders with `shopApi`. Tests run side by side, so never change the demo data. Products are deleted after the test.
3. `openAdmin` opens the admin app, already signed in. All tests share one session: never sign it out.
4. Find things by their role and by the interface's `texts`, never by CSS classes.

## How it is built

[Playwright](https://playwright.dev) with TypeScript, and [axe-core](https://github.com/dequelabs/axe-core) for accessibility.

| Folder | Holds |
|---|---|
| `tests/shop/` | The journeys in the shop |
| `tests/admin/` | The journeys in the admin app. `manage-markets.spec.ts` changes the whole shop, so it runs alone, after all others |
| `support/` | Helpers: the API, sign-in, page steps, settings |
| `support/scenario-report/` | Writes the report. Its own tests: `npm run test:report` |
| `reports/` | The HTML reports, one folder per run |

1. The tests read the interface texts and the API types from `web/src`, so a changed label does not break them.
2. The version of `@playwright/test` must be the one of the image in `dev-docker/compose.yaml`, which has the browsers.
3. `./dev lint web` checks this folder too.
