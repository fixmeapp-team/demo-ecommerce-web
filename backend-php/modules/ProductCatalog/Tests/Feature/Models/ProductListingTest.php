<?php

declare(strict_types=1);

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ProductCatalog\Models\ProductListing;

uses(RefreshDatabase::class);

const CATALOG_MIGRATIONS = 'modules/ProductCatalog/Database/Migrations';

it('puts every product on sale in Vietnam as it was', function () {
    (require base_path(CATALOG_MIGRATIONS.'/2026_12_07_000014_drop_market_columns_of_products.php'))->down();
    Schema::drop('product_listings');
    $categoryId = ProductCategory::factory()->create()->id;
    $saveOldProduct = fn (string $skuText, array $columnMap): bool => DB::table('products')->insert([
        'id' => (string) Str::uuid7(), 'category_id' => $categoryId, 'sku' => $skuText, 'price' => 1000, 'is_active' => true, ...array_map(
            fn (mixed $columnValue): mixed => is_array($columnValue) ? json_encode($columnValue) : $columnValue, $columnMap,
        ),
    ]);
    $saveOldProduct('ACTIVE', ['name' => ['vi' => 'Loa', 'en' => 'Speaker'], 'description' => ['vi' => 'Nhỏ.'], 'price' => 490_000]);
    $saveOldProduct('HIDDEN', ['name' => ['en' => 'Cable'], 'is_active' => false]);
    $saveOldProduct('DELETED', ['name' => ['vi' => 'Cũ'], 'deleted_at' => now()]);

    foreach (['000013_create_product_listings_table', '000014_drop_market_columns_of_products'] as $migrationName) {
        (require base_path(CATALOG_MIGRATIONS."/2026_12_07_{$migrationName}.php"))->up();
    }

    $listingMap = ProductListing::query()->with(['market', 'productItem' => fn (BelongsTo $productRelation) => $productRelation->withoutGlobalScopes()])->get()->keyBy('productItem.sku');
    expect(Schema::hasColumns('products', ['name']))->toBeFalse()
        ->and($listingMap)->toHaveCount(3)
        ->and($listingMap->pluck('market.code')->unique()->all())->toBe(['vn'])
        ->and($listingMap['ACTIVE']->only(['name', 'description', 'price', 'is_active']))
        ->toBe(['name' => 'Loa', 'description' => 'Nhỏ.', 'price' => 490_000, 'is_active' => true])
        ->and($listingMap['HIDDEN']->only(['name', 'description', 'is_active']))
        ->toBe(['name' => 'Cable', 'description' => null, 'is_active' => false])
        ->and($listingMap['DELETED']->price)->toBe(1000);
});

it('can go back to one price for each product', function () {
    ProductItem::factory()->withListing(['name' => 'Loa', 'price' => 490_000])->create(['sku' => 'SOLD']);
    ProductItem::factory()->withListing(['price' => 5])->create(['sku' => 'ENDED'])->productListings()->sole()->delete();
    $abroadProduct = ProductItem::factory()->create(['sku' => 'ABROAD']);
    $abroadProduct->productListings()->sole()->forceDelete();
    ProductListing::factory()->for($abroadProduct)->create();

    (require base_path(CATALOG_MIGRATIONS.'/2026_12_07_000014_drop_market_columns_of_products.php'))->down();

    $productMap = DB::table('products')->get()->keyBy('sku');
    expect($productMap['SOLD'])->name->toBe('{"vi":"Loa"}')->price->toBe(490_000)->is_active->toBe(1)
        ->and($productMap['ENDED'])->price->toBe(5)->is_active->toBe(0)
        ->and($productMap['ABROAD'])->name->toBe('{"vi":"ABROAD"}')->is_active->toBe(0);
});
