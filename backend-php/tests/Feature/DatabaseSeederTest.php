<?php

declare(strict_types=1);

use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\ProductCatalog\Models\ProductItem;

uses(RefreshDatabase::class);

/**
 * Every seeded row, without password hashes, which differ each time.
 */
function readSeededTables(): array
{
    return collect(['users', 'categories', 'products', 'orders', 'order_items', 'order_code_sequences'])
        ->mapWithKeys(fn (string $tableName): array => [
            $tableName => DB::table($tableName)->get()->map(fn (object $tableRow): array => array_diff_key((array) $tableRow, ['password' => true]))->all(),
        ])
        ->all();
}

it('creates the whole demo shop, and the same again the second time', function () {
    $this->freezeSecond();
    $this->seed(DatabaseSeeder::class);
    $firstTables = readSeededTables();

    expect(array_map(count(...), $firstTables))
        ->toMatchArray(['users' => 3, 'categories' => 6, 'products' => 38, 'orders' => 7, 'order_items' => 11]);

    // What visitors change goes back to the demo values.
    ProductItem::query()->where('sku', 'PHN-0001')->sole()->update(['price' => 1]);
    ProductItem::query()->where('sku', 'PHN-0002')->sole()->delete();
    $this->seed(DatabaseSeeder::class);

    expect(readSeededTables())->toEqual($firstTables);
});

it('refuses to run in production', function () {
    $this->app['env'] = 'production';

    expect(fn () => app(DatabaseSeeder::class)->run())->toThrow(RuntimeException::class);
    $this->assertDatabaseCount('users', 0);
});
