<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;

uses(RefreshDatabase::class);

beforeEach(fn () => $this->withHeader('Accept-Language', 'en'));

/**
 * Follows next_cursor and returns every SKU, in order.
 *
 * @return list<string>
 */
function readAllProductSkus(object $testCase, string $queryText): array
{
    $skuItems = [];
    $nextCursor = null;

    do {
        $pageJson = $testCase->getJson("/v1/products?{$queryText}".($nextCursor === null ? '' : '&cursor='.urlencode($nextCursor)))->assertOk()->json();
        array_push($skuItems, ...array_column($pageJson['items'], 'sku'));
        $nextCursor = $pageJson['next_cursor'];
    } while ($nextCursor !== null && count($skuItems) < 200);

    return $skuItems;
}

describe('GET /v1/products', function () {
    it('lists active products only, newest first, 20 per page', function () {
        $productCategory = ProductCategory::factory()->create();

        foreach (range(1, 22) as $productNumber) {
            Carbon::setTestNow(Carbon::parse('2026-12-01 08:00:00', 'UTC')->addMinutes($productNumber));
            ProductItem::factory()->for($productCategory)->create(['sku' => "SKU-{$productNumber}"]);
        }

        Carbon::setTestNow();
        ProductItem::factory()->for($productCategory)->asInactive()->create();
        ProductItem::factory()->for($productCategory)->create()->delete();

        $this->getJson('/v1/products')
            ->assertOk()
            ->assertJsonCount(20, 'items')
            ->assertJsonPath('items.0.sku', 'SKU-22')
            ->assertJsonPath('has_more', true);

        expect(readAllProductSkus($this, 'limit=5'))
            ->toBe(array_map(fn (int $productNumber): string => "SKU-{$productNumber}", range(22, 1)));
    });

    it('shows money as integers, text by language, and whether it is in stock, never how many', function () {
        ProductItem::factory()->create([
            'name' => ['vi' => 'Điện thoại', 'en' => 'Phone'],
            'description' => ['vi' => 'Mô tả'],
            'price' => 5_990_000,
            'image_url' => 'https://example.com/phone.jpg',
        ]);

        $this->getJson('/v1/products')
            ->assertOk()
            ->assertExactJsonStructure(['items' => ['*' => [
                'id', 'category_id', 'sku', 'name', 'description', 'price', 'currency', 'is_in_stock', 'image_url', 'created_at', 'updated_at',
            ]], 'next_cursor', 'has_more'])
            ->assertJsonPath('items.0.price', 5_990_000)
            ->assertJsonPath('items.0.currency', 'VND')
            ->assertJsonPath('items.0.name.vi', 'Điện thoại')
            ->assertJsonPath('items.0.name.en', 'Phone')
            ->assertJsonPath('items.0.description', ['vi' => 'Mô tả'])
            ->assertJsonPath('items.0.is_in_stock', true);
    });

    it('says when a product is out of stock', function () {
        ProductItem::factory()->asOutOfStock()->create();

        $this->getJson('/v1/products')->assertJsonPath('items.0.is_in_stock', false);
    });

    it('filters by one or several categories', function () {
        $productItems = ProductItem::factory()->count(3)->create();
        [$firstId, $secondId] = [$productItems[0]->category_id, $productItems[1]->category_id];

        $this->getJson("/v1/products?filter[category_id]={$firstId}")->assertJsonPath('items.*.category_id', [$firstId]);
        expect($this->getJson("/v1/products?filter[category_id]={$firstId},{$secondId}")->json('items.*.category_id'))
            ->toEqualCanonicalizing([$firstId, $secondId]);
    });

    it('filters by price', function (string $queryText, array $expectedPriceItems) {
        foreach ([50_000, 100_000, 300_000, 500_000, 500_001] as $productPrice) {
            ProductItem::factory()->create(['price' => $productPrice]);
        }

        $this->getJson("/v1/products?sort=price&{$queryText}")->assertOk()->assertJsonPath('items.*.price', $expectedPriceItems);
    })->with([
        'range' => ['filter[price][gte]=100000&filter[price][lte]=500000', [100_000, 300_000, 500_000]],
        'lower limit' => ['filter[price][gte]=500000', [500_000, 500_001]],
        'limits the wrong way round' => ['filter[price][gte]=500000&filter[price][lte]=100000', []],
    ]);

    it('refuses wrong parameters', function (string $queryText, string $fieldPath, string $errorCode) {
        $this->getJson("/v1/products?{$queryText}")
            ->assertBadRequest()
            ->assertJsonPath('code', 'bad_request')
            ->assertJsonPath('errors.0.field', $fieldPath)
            ->assertJsonPath('errors.0.code', $errorCode);
    })->with([
        'negative price' => ['filter[price][gte]=-1', 'filter[price][gte]', 'invalid_value'],
        'price that is not a number' => ['filter[price][lte]=cheap', 'filter[price][lte]', 'invalid_value'],
        'stock sort' => ['sort=stock_quantity', 'sort', 'not_sortable'],
        'stock filter' => ['filter[stock_quantity][gte]=1', 'filter[stock_quantity]', 'not_filterable'],
        'inactive products' => ['filter[is_active]=false', 'filter[is_active]', 'not_filterable'],
        'unknown relation' => ['include=orders', 'include', 'not_includable'],
    ]);

    it('searches the name in any language, and the SKU', function (string $searchText, array $expectedSkuItems) {
        ProductItem::factory()->create(['sku' => 'PHN-0001', 'name' => ['vi' => 'Điện thoại Mẫu A', 'en' => 'Sample Phone A']]);
        ProductItem::factory()->create(['sku' => 'LAP-0001', 'name' => ['vi' => 'Máy tính xách tay']]);

        $this->getJson('/v1/products?q='.urlencode($searchText))->assertOk()->assertJsonPath('items.*.sku', $expectedSkuItems);
    })->with([
        'Vietnamese with accents' => ['thoại Mẫu', ['PHN-0001']],
        'English, another case' => ['sample phone', ['PHN-0001']],
        'SKU' => ['lap-00', ['LAP-0001']],
        'no match' => ['tủ lạnh', []],
        'the JSON itself' => ['"vi"', []],
    ]);

    it('sorts by price, and by name in the request language', function () {
        ProductItem::factory()->create(['sku' => 'A', 'price' => 300, 'name' => ['vi' => 'Bàn', 'en' => 'table']]);
        ProductItem::factory()->create(['sku' => 'B', 'price' => 100, 'name' => ['vi' => 'Tai nghe', 'en' => 'Headphones']]);
        // No English name: English readers see, and sort by, the Vietnamese one.
        ProductItem::factory()->create(['sku' => 'C', 'price' => 200, 'name' => ['vi' => 'Loa']]);
        ProductItem::factory()->create(['sku' => 'D', 'price' => 200, 'name' => ['vi' => 'Cam', 'en' => 'Table']]);

        // One per page, so the cursor has to continue from every name, equal ones too.
        expect(readAllProductSkus($this, 'limit=1&sort=price'))->toBe(['B', 'C', 'D', 'A'])
            ->and(readAllProductSkus($this, 'limit=1&sort=-price'))->toBe(['A', 'D', 'C', 'B'])
            ->and(readAllProductSkus($this, 'limit=1&sort=name'))->toBe(['B', 'C', 'A', 'D'])
            ->and(readAllProductSkus($this, 'limit=1&sort=-name'))->toBe(['D', 'A', 'C', 'B']);

        $this->withHeader('Accept-Language', 'vi');
        expect(readAllProductSkus($this, 'limit=1&sort=name'))->toBe(['A', 'D', 'C', 'B']);
    });

    it('refuses a name cursor in another language', function () {
        ProductItem::factory()->count(2)->create();
        $nextCursor = $this->getJson('/v1/products?limit=1&sort=name')->json('next_cursor');

        $this->getJson('/v1/products?limit=1&sort=name&cursor='.urlencode($nextCursor), ['Accept-Language' => 'vi'])
            ->assertBadRequest()
            ->assertJsonPath('code', 'invalid_cursor');
    });

    it('embeds the category on request', function () {
        $productItem = ProductItem::factory()->create();

        $this->getJson('/v1/products?include=category')
            ->assertJsonPath('items.0.category.id', $productItem->category_id)
            ->assertJsonPath('items.0.category.slug', $productItem->productCategory->slug);
    });
});

describe('GET /v1/products/{product_id}', function () {
    it('shows an active product', function () {
        $productItem = ProductItem::factory()->create();

        $this->getJson("/v1/products/{$productItem->id}")
            ->assertOk()
            ->assertJsonPath('id', $productItem->id)
            ->assertJsonMissingPath('category')
            ->assertJsonMissingPath('stock_quantity');
        $this->getJson("/v1/products/{$productItem->id}?include=category")->assertOk()->assertJsonPath('category.id', $productItem->category_id);
    });

    it('answers 404 for an inactive, deleted, unknown or malformed id', function () {
        $inactiveProduct = ProductItem::factory()->asInactive()->create();
        $deletedProduct = ProductItem::factory()->create();
        $deletedProduct->delete();

        foreach ([$inactiveProduct->id, $deletedProduct->id, '01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f', 'not-a-uuid'] as $productId) {
            $this->getJson("/v1/products/{$productId}")->assertNotFound()->assertJsonPath('code', 'not_found');
        }
    });

    it('refuses unknown parameters', function (string $queryText, string $errorCode) {
        $productItem = ProductItem::factory()->create();

        $this->getJson("/v1/products/{$productItem->id}?{$queryText}")
            ->assertBadRequest()
            ->assertJsonPath('code', 'bad_request')
            ->assertJsonPath('errors.0.code', $errorCode);
    })->with([
        ['include=orders', 'not_includable'],
        ['include=', 'invalid_value'],
        ['include[]=category', 'invalid_value'],
        ['expand=category', 'invalid_value'],
        ['include=%FF', 'not_includable'],
    ]);
});
