<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ProductCatalog\Models\ProductListing;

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

    it('shows money as integers, texts of the market, and whether it is in stock, never how many', function () {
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
            ->assertJsonPath('items.0.name', 'Điện thoại')
            ->assertJsonPath('items.0.description', 'Mô tả')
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

    it('searches the name in the market, and the SKU', function (string $searchText, array $expectedSkuItems) {
        ProductItem::factory()->create(['sku' => 'PHN-0001', 'name' => ['vi' => 'Điện thoại Mẫu A', 'en' => 'Sample Phone A']]);
        ProductItem::factory()->create(['sku' => 'LAP-0001', 'name' => ['vi' => 'Máy tính xách tay']]);

        $this->getJson('/v1/products?q='.urlencode($searchText))->assertOk()->assertJsonPath('items.*.sku', $expectedSkuItems);
    })->with([
        'Vietnamese with accents' => ['thoại Mẫu', ['PHN-0001']],
        'another case' => ['MẫU a', ['PHN-0001']],
        'a name that this market does not have' => ['sample phone', []],
        'SKU' => ['lap-00', ['LAP-0001']],
        'no match' => ['tủ lạnh', []],
        'the JSON itself' => ['"vi"', []],
    ]);

    it('sorts by price and by name', function () {
        ProductItem::factory()->create(['sku' => 'A', 'price' => 300, 'name' => ['vi' => 'bàn', 'en' => 'zebra']]);
        ProductItem::factory()->create(['sku' => 'B', 'price' => 100, 'name' => ['vi' => 'Tai nghe', 'en' => 'Headphones']]);
        ProductItem::factory()->create(['sku' => 'C', 'price' => 200, 'name' => ['vi' => 'Loa']]);
        ProductItem::factory()->create(['sku' => 'D', 'price' => 200, 'name' => ['vi' => 'loa', 'en' => 'Table']]);

        // One per page, so the cursor has to continue from every name, equal ones too.
        expect(readAllProductSkus($this, 'limit=1&sort=price'))->toBe(['B', 'C', 'D', 'A'])
            ->and(readAllProductSkus($this, 'limit=1&sort=-price'))->toBe(['A', 'D', 'C', 'B'])
            ->and(readAllProductSkus($this, 'limit=1&sort=name'))->toBe(['A', 'C', 'D', 'B'])
            ->and(readAllProductSkus($this, 'limit=1&sort=-name'))->toBe(['B', 'D', 'C', 'A']);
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

describe('in several markets', function () {
    beforeEach(fn () => $this->withoutHeader('Accept-Language'));

    it('shows a product with the text and price of the market', function () {
        $productItem = ProductItem::factory()->create(['name' => ['vi' => 'Loa'], 'price' => 490_000]);
        ProductListing::factory()->for($productItem)->create(['name' => 'Speaker', 'description' => 'Small.', 'price' => 1999]);

        $this->getJson("/v1/products/{$productItem->id}", ['X-Market' => 'intl'])
            ->assertHeader('Content-Market', 'intl')
            ->assertJsonPath('name', 'Speaker')->assertJsonPath('description', 'Small.')
            ->assertJsonPath('price', 1999)->assertJsonPath('currency', 'USD');
        $this->getJson("/v1/products/{$productItem->id}", ['X-Market' => 'vn'])
            ->assertJsonPath('name', 'Loa')->assertJsonPath('description', null)
            ->assertJsonPath('price', 490_000)->assertJsonPath('currency', 'VND');
    });

    it('sells a product only where it has an active listing', function (?array $listingState) {
        $productItem = ProductItem::factory()->create();

        if ($listingState !== null) {
            ProductListing::factory()->for($productItem)->create($listingState);
        }

        $this->getJson("/v1/products/{$productItem->id}", ['X-Market' => 'intl'])->assertNotFound();
        $this->getJson('/v1/products', ['X-Market' => 'intl'])->assertJsonCount(0, 'items');
        $this->getJson("/v1/products/{$productItem->id}", ['X-Market' => 'vn'])->assertOk();
        $this->getJson('/v1/products', ['X-Market' => 'vn'])->assertJsonCount(1, 'items');
    })->with(['no listing' => [null], 'hidden' => [['is_active' => false]], 'ended' => [['deleted_at' => '2026-12-01 08:00:00']]]);

    it('sells a product abroad only', function () {
        $productItem = ProductItem::factory()->asInactive()->create();
        ProductListing::factory()->for($productItem)->create();

        $this->getJson("/v1/products/{$productItem->id}", ['X-Market' => 'intl'])->assertOk();
        $this->getJson("/v1/products/{$productItem->id}", ['X-Market' => 'vn'])->assertNotFound();
    });

    it('searches, filters and sorts by what the market shows', function () {
        foreach ([['A', 100_000, 'Loa', 2500, 'Speaker'], ['B', 200_000, 'Tai nghe', 1500, 'Headphones'], ['C', 300_000, 'Cáp', 900, 'Cable']] as [$itemSku, $dongPrice, $vietnameseName, $dollarPrice, $englishName]) {
            $productItem = ProductItem::factory()->create(['sku' => $itemSku, 'price' => $dongPrice, 'name' => ['vi' => $vietnameseName]]);
            ProductListing::factory()->for($productItem)->create(['name' => $englishName, 'price' => $dollarPrice]);
        }

        $findSkus = function (string $marketCode, string $queryText): array {
            app()->forgetScopedInstances();

            return $this->getJson("/v1/products?{$queryText}", ['X-Market' => $marketCode])->assertOk()->json('items.*.sku');
        };

        expect($findSkus('intl', 'q=speak'))->toBe(['A'])
            ->and($findSkus('vn', 'q=speak'))->toBe([])
            ->and($findSkus('intl', 'filter[price][gte]=1000&filter[price][lte]=2000'))->toBe(['B'])
            ->and($findSkus('vn', 'filter[price][gte]=1000&filter[price][lte]=2000'))->toBe([])
            ->and($findSkus('intl', 'sort=price'))->toBe(['C', 'B', 'A'])
            ->and($findSkus('vn', 'sort=price'))->toBe(['A', 'B', 'C'])
            ->and($findSkus('intl', 'sort=name'))->toBe(['C', 'B', 'A'])
            ->and($findSkus('vn', 'sort=name'))->toBe(['C', 'A', 'B']);
    });

    it('refuses the cursor of another market', function (string $sortText) {
        foreach (ProductItem::factory()->count(2)->create() as $productItem) {
            ProductListing::factory()->for($productItem)->create();
        }

        $nextCursor = urlencode($this->getJson("/v1/products?limit=1&sort={$sortText}", ['X-Market' => 'vn'])->json('next_cursor'));
        app()->forgetScopedInstances();

        $this->getJson("/v1/products?limit=1&sort={$sortText}&cursor={$nextCursor}", ['X-Market' => 'intl'])
            ->assertBadRequest()->assertJsonPath('code', 'invalid_cursor');
    })->with(['created_at', 'name', 'price']);

    it('names no category that the market does not list', function () {
        $productItem = ProductItem::factory()->for(ProductCategory::factory()->state(['name' => ['vi' => 'Âm thanh']]))->create();
        ProductListing::factory()->for($productItem)->create();

        $this->getJson("/v1/products/{$productItem->id}?include=category", ['X-Market' => 'intl'])->assertOk()->assertJsonPath('category', null);
        $this->getJson("/v1/products/{$productItem->id}?include=category", ['X-Market' => 'vn'])->assertJsonPath('category.name.vi', 'Âm thanh');
    });

    it('is out of stock in every market', function () {
        $productItem = ProductItem::factory()->asOutOfStock()->create();
        ProductListing::factory()->for($productItem)->create();

        foreach (['vn', 'intl'] as $marketCode) {
            $this->getJson("/v1/products/{$productItem->id}", ['X-Market' => $marketCode])->assertJsonPath('is_in_stock', false);
        }
    });
});
