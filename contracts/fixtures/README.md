# Demo data

`demo-shop.json` is the demo shop: accounts, categories, products and orders. The seeder of every backend loads this file and must create the same rows from it, so the backends can be compared side by side.

| Section | Notes |
|---|---|
| `accounts` | `password` is plain text here and stored as a bcrypt hash (`../database.md`, rule 5). `roles` holds `code` values of the `roles` table; an account gets exactly these roles. `two_factor_secret` is the secret of the admin's authenticator app in base32, stored encrypted (rule 10) and already confirmed; an account without it has no row. Demo only: never seed a production database. |
| `categories` | Parents come before their children. |
| `products` | `listings` has one entry for each market the product is offered in: some have one, most have both. `currency` is there to read and check; it is always that of the market. `stock_quantity` is what is left after the demo orders; seeding an order does not take stock. |
| `orders` | From both markets, oldest first. Written directly, not placed through the API. |

Rules for a seeder:

1. **Same ids.** Every row uses the `id` in the file. Seeding again sets these rows back to the values in the file and leaves other rows alone.
2. **Times are relative.** `…_minutes_ago` counts back from the moment of seeding, so the demo always looks recent. `created_at` and `updated_at` are both set from `created_minutes_ago`; `null` leaves the column empty.
3. **Orders.** `customer_email` and `product_sku` point to the other sections. The SKU is copied from the product, the name from its listing in the market of the order; `unit_price` is the price paid, which may differ from today's price. `line_total`, `subtotal` and `total` are computed, `shipping_fee` is 0, and `currency` is that of the market. The `code` comes from `order_code_sequences` for the month the order was created in, in file order; an order that already exists keeps its code.

The demo order in `pending_payment` is canceled 30 minutes after it was created if the unpaid-order job runs. Seed again to get it back.

`emma@example.com` lives abroad and buys in International. `an@example.com` has orders in both markets.

Product images are placeholders made by [placehold.co](https://placehold.co) from the text in the URL. The product and brand names are invented.
