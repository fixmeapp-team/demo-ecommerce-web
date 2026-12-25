<?php

declare(strict_types=1);

use App\Models\Market;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\OrderProcessing\Models\OrderLineItem;
use Modules\OrderProcessing\Models\SalesOrder;
use Modules\ProductCatalog\Models\ProductItem;

// Not RefreshDatabase: SQLite changes a table by making it again, and inside a transaction that
// would delete the rows that refer to it.
uses(DatabaseMigrations::class);

it('keeps the orders of before as they were, in Vietnam', function () {
    $orderMigration = require base_path('modules/OrderProcessing/Database/Migrations/2026_12_07_000017_add_market_to_orders_table.php');
    $salesOrder = SalesOrder::factory()
        ->withProduct(ProductItem::factory()->withListing(['name' => 'Loa "Mini"', 'price' => 490_000])->create())
        ->withProduct(ProductItem::factory()->withListing(['name' => 'Cáp'])->create())
        ->create(['updated_at' => '2026-01-02 03:04:05'])->refresh();
    $orderBefore = $salesOrder->toArray();

    $orderMigration->down();
    expect(Schema::hasColumn('orders', 'market_id'))->toBeFalse()
        ->and(DB::table('order_items')->orderBy('id')->pluck('name')->map(fn (string $nameJson): array => json_decode($nameJson, true))->all())
        ->toBe([['vi' => 'Loa "Mini"'], ['vi' => 'Cáp']])
        ->and(json_decode(DB::table('orders')->value('shipping_address'), true))
        ->toHaveKeys(['recipient_name', 'city'])->not->toHaveKeys(['country_code', 'region', 'postal_code']);
    DB::table('order_items')->where('name', 'like', '%Mini%')->update(['name' => '{"en": "Speaker"}']);
    $orderMigration->up();

    expect($salesOrder->refresh()->toArray())->toEqual($orderBefore)
        ->and($salesOrder->market->code)->toBe('vn')
        ->and(OrderLineItem::query()->orderBy('id')->pluck('name')->all())->toBe(['Speaker', 'Cáp']);
});

it('is found by its market', function () {
    [$soldInVietnam, $soldAbroad] = [SalesOrder::factory()->create(), SalesOrder::factory()->for(Market::query()->where('code', 'intl')->sole())->create()];

    expect(SalesOrder::queryForMarket($soldAbroad->market)->pluck('id')->all())->toBe([$soldAbroad->id])
        ->and(SalesOrder::queryForMarket(null)->pluck('id')->all())->toEqualCanonicalizing([$soldInVietnam->id, $soldAbroad->id]);
});
