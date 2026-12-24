<?php

declare(strict_types=1);

use App\Models\Market;
use App\Services\DemoFixture;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Modules\ProductCatalog\Database\Seeders\ProductCatalogSeeder;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ProductCatalog\Models\ProductListing;

uses(RefreshDatabase::class);

it('uses only data that the admin API accepts', function () {
    useAdminSession();
    $demoFixture = app(DemoFixture::class);
    $newIdMap = [];

    foreach ($demoFixture->getRows('categories') as $categoryRow) {
        $parentId = $categoryRow['parent_id'] === null ? null : $newIdMap[$categoryRow['parent_id']];
        $newIdMap[$categoryRow['id']] = $this->postJson('/v1/admin/categories', [...$categoryRow, 'parent_id' => $parentId])
            ->assertCreated()->json('id');
    }

    foreach ($demoFixture->getRows('products') as $productRow) {
        $productBody = [...$productRow, 'category_id' => $newIdMap[$productRow['category_id']]];

        $this->postJson('/v1/admin/products', $productBody)->assertCreated();
    }
});

it('has products in every state', function () {
    $this->seed(ProductCatalogSeeder::class);

    expect(ProductListing::query()->where('is_active', false)->exists())->toBeTrue()
        ->and(ProductListing::query()->whereNull('description')->exists())->toBeTrue()
        ->and(ProductItem::query()->where('stock_quantity', 0)->exists())->toBeTrue()
        ->and(ProductItem::query()->has('productListings', '=', 1)->exists())->toBeTrue();

    foreach (Market::query()->get() as $market) {
        app()->forgetScopedInstances();
        $this->getJson('/v1/products?limit=100', ['X-Market' => $market->code])->assertOk()
            ->assertJsonCount(ProductItem::queryOffered($market)->count(), 'items');
    }
});

it('sets changed listings back', function () {
    $this->seed(ProductCatalogSeeder::class);
    $listingCount = ProductListing::query()->count();
    $productItem = ProductItem::query()->has('productListings', '=', 1)->firstOrFail();
    ProductListing::factory()->for($productItem)->create();
    ProductListing::query()->whereKey('01940000-0006-7000-8000-000000000001')->update(['id' => (string) Str::uuid7(), 'price' => 1, 'deleted_at' => now()]);

    $this->seed(ProductCatalogSeeder::class);

    expect(ProductListing::query()->count())->toBe($listingCount)->and(ProductListing::query()->where('price', 1)->exists())->toBeFalse();
});
