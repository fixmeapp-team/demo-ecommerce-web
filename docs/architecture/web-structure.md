# Structure of the web app

`web/` holds two React apps (client only): the shop, and the admin app. They share code, but are built and served separately, on different addresses. They talk to any of the backends through the contract, and know nothing about which one.

## Folders

```
web/src/
  shop-main.tsx   starts the shop
  admin-main.tsx  starts the admin app
  app/            routes of each app, page layouts, providers, error pages, styles
  features/       one folder per part of the shop
    catalog/      browse and search products
    account/      sign up, sign in, profile
    cart/
    order/        checkout, payment, order history
    admin/        sections and overview of the admin app
    admin-session/  signing in to the admin app, and the end of a session
    admin-catalog/  products and categories for admins
    admin-market/ the markets: which are open, and the default one
    admin-order/  orders for admins
    admin-user/   users, blocking and roles for admins
    admin-change/ who changed what
  shared/         used by several features; knows nothing about any of them
    api/          the client, and the types generated from the contract
    components/   buttons, fields, tables, dialogs
    language/     interface texts, and which language is shown
    market/       the market of the address, the first choice of a visitor
    format/       money, dates, names
    settings/     VITE_* settings
    testing/      helpers for tests
```

`web/e2e/` holds the end-to-end tests ([`web/README.md`](../../web/README.md#end-to-end-tests)).

Create a folder when the first file needs it.

## Rules

1. **Imports go one way**: `app` → `features` → `shared`. A feature may use another feature (checkout reads the cart), but never in a circle. The linter refuses circles.
2. **A page calls the API through the hooks of its feature** (`features/<name>/<name>-api.ts`), never with `fetch`.
3. **Server data lives in TanStack Query**, not in component state. Filters, search and sorting live in the address, so that Back, reload and shared links keep them.
4. **The API decides.** The app checks fields early to save the user a round trip, but the backend's answer is what counts. Totals come from the API.
5. **No text in components.** Interface texts are in `shared/language`, in Vietnamese and American English.
6. **The shop contains nothing of the admin app.** Its build fails when an import brings in `features/admin*` or a call to `/v1/admin`.
7. **The admin app knows no secret.** Its session is a cookie that scripts cannot read. Never store anything about it, and never send the shop's token there.
8. **Nothing runs in a page but its own files.** The Content Security Policy in `vite.config.ts` refuses inline scripts and scripts, fonts and requests of other sites.

## Markets

[`markets.md`](markets.md) explains what a market is and how to add one. In the web apps:

1. **Every address of the shop begins with its market**: `/vn/products`, `/intl/products`. The router adds it, so links in the code are written without it: `to="/products"`.
2. **`prepareMarket` finds the market before the first page.** An address without one, such as an old link, gets the visitor's: the one chosen with the switch, then one in a language of the browser, then the one for all other countries, then the default. An address with an unknown first word before a page, such as `/xx/products`, may be of a market that is closed. The shop says so and links to the others. It never opens another market by itself, because prices differ.
3. **A market never changes while the page is open.** The switch loads a new page. So no price, no cached answer and no late answer of one market can appear in the other.
4. **Every request sends `X-Market`.** A request that asks about another market sets the header itself.
5. **What the browser keeps for a market** (guest cart, half-finished checkout, order whose answer was lost) is made with `createMarketText`. After signing in, each guest cart moves to the customer's cart of the same market.
6. The market decides the language, the currency and how numbers and dates are written. The admin app has no market; there the user chooses the language. Its first language is that of the default market, which admins choose under Markets.
7. **An amount is a whole number in the smallest unit of its currency**, together with that currency, everywhere in the code and in the address. `MoneyText` and `readMoneyAmount` are the only places that know decimals.

## Calling the API

```ts
const { data } = useQuery({
  queryKey: ["product", productId],
  queryFn: () => readAnswer(shopApi.GET("/v1/products/{product_id}", { params: { path: { product_id: productId } } })),
});
```

1. Paths, parameters and answers are typed from the contract.
2. Every failure is an `ApiProblem` with the contract's `code`. Show it with `describeProblem`; the API's texts are already in the user's language.
3. `401 unauthenticated` ends the session everywhere. No page has to handle it. In the admin app the page stays open behind the sign-in, with everything that was typed.
4. Reading is repeated twice after a network or server failure. Writing is never repeated.
5. Use `usePagedList` for lists. It handles cursors, double clicks and expired cursors.
6. Data of one user, such as the cart and orders, needs a key from `makePrivateKey`, so that the next user of the browser never sees it. The admin app forgets all data when the admin signs out.
7. Dates, money and names go through `shared/format`; texts written by admins through `translate` of `useLanguage`.

In tests, `answerRequest("get", "/v1/products", …)` plays the backend. A request without an answer fails the test.

## Names

The `naming-conventions` skill applies: functions start with a verb and names have two words. For React:

| What | Rule | Example |
|---|---|---|
| Component | PascalCase noun with two words, like a type. One main component per file, named after it. | `ProductCard.tsx` |
| Hook | `use` counts as the verb | `useProductList` |
| Component props | `<Component>Props` | `ProductCardProps` |
| Other files | kebab-case | `api-client.ts` |
| Test | next to the file it tests | `ProductCard.test.tsx` |
| Folders | One word is fine, as in Laravel modules | `catalog` |

Names fixed by React, HTML, a library or the contract stay as they are: `children`, `onClick`, `label`, `items`, `next_cursor`.

## Tests

| Level | Tool | Tests |
|---|---|---|
| Unit | Vitest | Functions: formatting, error handling, conversions |
| Component | Vitest, Testing Library | Pages and components as a user sees them, against a fake API (MSW) |
| End-to-end | Playwright | Main journeys in a real browser against a real backend |

Find elements by role and name, as a user or a screen reader would.
