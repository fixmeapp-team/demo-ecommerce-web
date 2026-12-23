<?php

declare(strict_types=1);

use App\Services\DemoFixture;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\ProductCatalog\Database\Seeders\ProductCatalogSeeder;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

it('uses only data that the admin API accepts', function () {
    $this->actingAs(UserAccount::factory()->asAdmin()->create(), 'sanctum');
    $demoFixture = app(DemoFixture::class);
    $newIdMap = [];

    foreach ($demoFixture->getRows('categories') as $categoryRow) {
        $parentId = $categoryRow['parent_id'] === null ? null : $newIdMap[$categoryRow['parent_id']];
        $newIdMap[$categoryRow['id']] = $this->postJson('/v1/admin/categories', [...$categoryRow, 'parent_id' => $parentId])
            ->assertCreated()->json('id');
    }

    foreach ($demoFixture->getRows('products') as $productRow) {
        $productBody = [...$productRow, 'category_id' => $newIdMap[$productRow['category_id']]];

        // The API has no "no description" value; the field is left out.
        $this->postJson('/v1/admin/products', array_filter($productBody, fn (mixed $fieldValue): bool => $fieldValue !== null))
            ->assertCreated();
    }
});

it('has products in every state', function () {
    $this->seed(ProductCatalogSeeder::class);

    expect(ProductItem::query()->where('is_active', false)->exists())->toBeTrue()
        ->and(ProductItem::query()->where('is_active', true)->where('stock_quantity', 0)->exists())->toBeTrue()
        ->and(ProductItem::query()->whereNull('description')->exists())->toBeTrue()
        ->and(ProductItem::query()->whereNull('name->en')->exists())->toBeTrue();
    $this->getJson('/v1/products?limit=100')->assertOk()
        ->assertJsonCount(ProductItem::queryVisible()->count(), 'items');
});
