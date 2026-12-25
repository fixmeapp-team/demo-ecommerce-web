# Markets

A market is a place where the shop sells, with **one language, one currency and its own prices**. The shop has two: `vn` (Vietnamese, đồng) and `intl` (American English, US dollars).

| Different in each market | The same everywhere |
|---|---|
| Whether a product is offered, its name, description and price | SKU, category, picture |
| The customer's cart | The account |
| Orders: currency, names of the items, where they are delivered to | **Stock**: the last one is sold once |
| Address in the shop: `/vn/…`, `/intl/…` | Users, admins, the change log |

## Rules

1. **Prices are never converted.** An admin sets the price in every market. A product without one is not offered there.
2. **The client names the market** with the header `X-Market`. Without it, the default market answers. An unknown or closed one is `400 unknown_market`, never another market instead.
3. **The market decides the language, not the other way round.** The address of a page always means the same language and currency, whoever opens it.
4. **A market with a `country_code` delivers to that country only.** The one without delivers to every country that has no open market.
5. **Exactly one market is the default**, and it is always open. Its language is the default language: every category needs a name in it.
6. Code, language, currency and country of a market never change. Carts and orders rely on them.

Admins open and close markets, rename and sort them, and choose the default on the page "Markets" of the admin app.

Shipping is free in every market, and taxes and customs are not calculated.

## Add a market

As an example, Singapore: English, US dollars.

1. **Contract.** Add the market to `contracts/database.md` ("markets").
2. **Migration**, the same on every backend: insert a row into `markets`. Set `is_active` to `false`, so that nobody shops there yet.

   | Column | Value |
   |---|---|
   | `code` | `sg`: what is in the address and in `X-Market`. Not the first word of a page of the shop, such as `cart`. |
   | `name` | `Singapore`, in the market's language |
   | `locale` | `en-SG` |
   | `currency` | `USD` |
   | `country_code` | `SG`. From the moment the market opens, International no longer delivers there. |
   | `position` | `3` |

3. **Offer products.** The admin app shows the closed market on every product. Give the products a name and a price there. A category is shown when it has a name in the market's language.
4. **Open it** on the page "Markets".
5. **Tests.** `testing-contract/tests/test_markets.py` lists the markets. `ShopData.set_default_market` needs the language of the new one.

The two apps need no change. They read the markets from the API.

### With a new currency

Do this before step 2:

1. `Currency` in `contracts/openapi.yaml`.
2. The `CHECK` constraint `markets_currency_check`, with a migration on every backend.
3. The currencies of the backend. In PHP: `App\Enums\CurrencyCode`, with the number of its decimals.
4. `npm run generate:api` in `web/`. The browser knows the symbol and the decimals.

### With a new language

Do this before step 2:

1. `LocalizedText`, `LocalizedTextInput` and `filter[missing_language]` in `contracts/openapi.yaml`.
2. The languages of the backend. In PHP: `App\Enums\LanguageCode`, and the messages in `lang/<code>/`. A missing message is shown in English.
3. `LANGUAGE_CODES`, `LOCALE_MAP` and a file `text-<code>.ts` in `web/src/shared`. TypeScript names every text that is missing.

Without the third part the market works, but its buttons and labels are in a language of the visitor's browser that the shop has, or else in the default language. Products are still shown in the market's language.

### Addresses

`CountryAddressRule` in PHP and "ShippingAddress" in the contract know for some countries whether a region or a postal code is needed. For all others both are optional. Add the country there if parcels need them.
