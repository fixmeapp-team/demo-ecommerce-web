<?php

declare(strict_types=1);

use App\Models\Market;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ProductCatalog\Models\ProductListing;

uses(RefreshDatabase::class);

it('puts every product on sale in Vietnam as it was', function () {
    $activeProduct = ProductItem::factory()->create(['name' => ['vi' => 'Loa', 'en' => 'Speaker'], 'description' => ['vi' => 'Nhỏ.'], 'price' => 490_000]);
    $hiddenProduct = ProductItem::factory()->asInactive()->create(['name' => ['en' => 'Cable']]);
    $deletedProduct = ProductItem::factory()->create();
    $deletedProduct->delete();
    Schema::drop('product_listings');

    (require base_path('modules/ProductCatalog/Database/Migrations/2026_12_07_000013_create_product_listings_table.php'))->up();

    $listingMap = ProductListing::query()->get()->keyBy('product_id');
    expect($listingMap)->toHaveCount(3)
        ->and($listingMap->pluck('market_id')->unique()->all())->toBe([Market::query()->where('code', 'vn')->sole()->id])
        ->and($listingMap[$activeProduct->id]->only(['name', 'description', 'price', 'is_active']))
        ->toBe(['name' => 'Loa', 'description' => 'Nhỏ.', 'price' => 490_000, 'is_active' => true])
        ->and($listingMap[$hiddenProduct->id]->only(['name', 'description', 'is_active']))
        ->toBe(['name' => 'Cable', 'description' => null, 'is_active' => false])
        ->and($listingMap[$deletedProduct->id]->price)->toBe($deletedProduct->price);
});
