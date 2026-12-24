<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ProductCatalog\Models\ProductListing;
use Modules\UserAccount\Models\AdminChange;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Accept-Language', 'en');
    useAdminSession();
});

function makeProductBody(array $overrideMap = []): array
{
    return [
        'category_id' => ProductCategory::factory()->create()->id,
        'sku' => 'PHN-0001',
        'stock_quantity' => 25,
        'image_url' => 'https://example.com/images/phone-a.jpg',
        'listings' => [makeListingRow()],
        ...$overrideMap,
    ];
}

function makeListingRow(array $overrideMap = []): array
{
    return [
        'market_code' => 'vn',
        'name' => 'Điện thoại Mẫu A',
        'description' => 'Màn hình 6,1 inch.',
        'price' => 5_990_000,
        'currency' => 'VND',
        'is_active' => true,
        ...$overrideMap,
    ];
}

it('is for admins only', function (string $httpMethod, string $urlPath) {
    expectAdminsOnly($httpMethod, $urlPath);
})->with([
    ['GET', '/v1/admin/products'],
    ['POST', '/v1/admin/products'],
    ['GET', '/v1/admin/products/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f'],
    ['PATCH', '/v1/admin/products/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f'],
    ['DELETE', '/v1/admin/products/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f'],
]);

describe('POST /v1/admin/products', function () {
    it('creates a product that shoppers see at once', function () {
        $productJson = $this->postJson('/v1/admin/products', makeProductBody())
            ->assertCreated()
            ->assertExactJsonStructure([
                'id', 'category_id', 'sku', 'is_in_stock', 'image_url', 'created_at', 'updated_at', 'stock_quantity',
                'listings' => ['*' => ['market_code', 'name', 'description', 'price', 'currency', 'is_active', 'created_at', 'updated_at']],
            ])
            ->assertJsonPath('listings.0.price', 5_990_000)
            ->assertJsonPath('stock_quantity', 25)
            ->assertJsonPath('is_in_stock', true)
            ->json();

        $this->getJson("/v1/products/{$productJson['id']}")->assertOk()->assertJsonPath('sku', 'PHN-0001');
    });

    it('accepts a free product without optional fields', function () {
        $productBody = makeProductBody(['listings' => [['market_code' => 'intl', 'name' => 'Gift', 'price' => 0]]]);
        unset($productBody['image_url']);

        $this->postJson('/v1/admin/products', $productBody)
            ->assertCreated()
            ->assertJsonPath('image_url', null)
            ->assertJsonPath('listings.0.price', 0)
            ->assertJsonPath('listings.0.currency', 'USD')
            ->assertJsonPath('listings.0.description', null)
            ->assertJsonPath('listings.0.is_active', true);
    });

    it('offers a product in both markets, whatever the order sent', function () {
        $listingRows = [makeListingRow(['market_code' => 'intl', 'name' => 'Sample Phone A', 'price' => 24_900, 'currency' => 'USD']), makeListingRow()];

        $this->postJson('/v1/admin/products', makeProductBody(['listings' => $listingRows]))
            ->assertCreated()
            ->assertJsonPath('listings.*.market_code', ['vn', 'intl'])
            ->assertJsonPath('listings.*.price', [5_990_000, 24_900])
            ->assertJsonPath('listings.*.currency', ['VND', 'USD']);
    });

    it('names each wrong field of a listing, and creates nothing', function (mixed $listingRows, string $fieldPath, string $errorCode) {
        $this->postJson('/v1/admin/products', makeProductBody(['listings' => $listingRows]))
            ->assertUnprocessable()->assertJsonPath('errors.0.field', $fieldPath)->assertJsonPath('errors.0.code', $errorCode);

        $this->assertDatabaseCount('products', 0);
    })->with([
        'no listing' => [[], 'listings', 'required'],
        'not a list' => [['vn' => makeListingRow()], 'listings', 'invalid_type'],
        'a text in the list' => [['vn'], 'listings.0', 'invalid_type'],
        'no market' => [[makeListingRow(['market_code' => null])], 'listings.0.market_code', 'required'],
        'unknown market' => [[makeListingRow(['market_code' => 'fr'])], 'listings.0.market_code', 'not_supported'],
        'one market twice' => [[makeListingRow(), makeListingRow()], 'listings.1.market_code', 'already_taken'],
        'too many' => [array_fill(0, 5000, makeListingRow()), 'listings.1.market_code', 'already_taken'],
        'no name' => [[makeListingRow(['name' => ' '])], 'listings.0.name', 'required'],
        'long name' => [[makeListingRow(['name' => str_repeat('a', 2001)])], 'listings.0.name', 'too_long'],
        'texts in languages' => [[makeListingRow(['name' => ['vi' => 'Loa']])], 'listings.0.name', 'invalid_type'],
        'no price' => [[makeListingRow(['price' => null])], 'listings.0.price', 'required'],
        'negative price' => [[makeListingRow(['price' => -1])], 'listings.0.price', 'out_of_range'],
        'huge price' => [[makeListingRow(['price' => 1_000_000_000_001])], 'listings.0.price', 'out_of_range'],
        'decimal price' => [[makeListingRow(['price' => 99.5])], 'listings.0.price', 'invalid_type'],
        'price as text' => [[makeListingRow(['price' => '100'])], 'listings.0.price', 'invalid_type'],
        'currency of another market' => [[makeListingRow(['market_code' => 'intl'])], 'listings.0.currency', 'not_supported'],
        'no currency' => [[makeListingRow(['currency' => null])], 'listings.0.currency', 'required'],
        'active as text' => [[makeListingRow(['is_active' => 'yes'])], 'listings.0.is_active', 'invalid_type'],
    ]);

    it('names each wrong field', function (array $overrideMap, string $fieldPath, string $errorCode) {
        $this->postJson('/v1/admin/products', makeProductBody($overrideMap))
            ->assertUnprocessable()
            ->assertJsonCount(1, 'errors')
            ->assertJsonPath('errors.0.field', $fieldPath)
            ->assertJsonPath('errors.0.code', $errorCode);

        $this->assertDatabaseCount('products', 0);
    })->with([
        'negative stock' => [['stock_quantity' => -1], 'stock_quantity', 'out_of_range'],
        'stock too large for the column' => [['stock_quantity' => 2_147_483_648], 'stock_quantity', 'out_of_range'],
        'unknown category' => [['category_id' => '01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f'], 'category_id', 'not_found'],
        'image that is not a URL' => [['image_url' => 'phone.jpg'], 'image_url', 'invalid_url'],
        'script URL' => [['image_url' => 'javascript:alert(1)'], 'image_url', 'invalid_url'],
        'long SKU' => [['sku' => str_repeat('A', 65)], 'sku', 'too_long'],
    ]);

    it('stores ids in lowercase, whatever was sent', function () {
        $categoryId = ProductCategory::factory()->create()->id;

        $productId = $this->postJson('/v1/admin/products', makeProductBody(['category_id' => strtoupper($categoryId)]))
            ->assertCreated()->assertJsonPath('category_id', $categoryId)->json('id');
        $this->patchJson("/v1/admin/products/{$productId}", ['category_id' => strtoupper($categoryId)])
            ->assertOk()->assertJsonPath('category_id', $categoryId);
        $this->getJson("/v1/admin/products/{$productId}?include=category")->assertJsonPath('category.id', $categoryId);
        $this->postJson('/v1/admin/categories', ['slug' => 'con', 'name' => ['vi' => 'Con'], 'parent_id' => strtoupper($categoryId)])
            ->assertCreated()->assertJsonPath('parent_id', $categoryId);
    });

    it('refuses the SKU of any product, deleted ones too', function () {
        ProductItem::factory()->create(['sku' => 'PHN-0001'])->delete();

        $this->postJson('/v1/admin/products', makeProductBody())
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'sku')
            ->assertJsonPath('errors.0.code', 'already_taken');
    });
});

describe('PATCH /v1/admin/products/{product_id}', function () {
    it('changes only the fields sent, never the listings', function () {
        $productItem = ProductItem::factory()->create(['stock_quantity' => 5]);
        $oldJson = $this->getJson("/v1/admin/products/{$productItem->id}")->json();

        $newJson = $this->patchJson("/v1/admin/products/{$productItem->id}", ['stock_quantity' => 0, 'price' => 1, 'listings' => []])->assertOk()->json();

        unset($oldJson['updated_at'], $newJson['updated_at']);
        expect($newJson)->toEqual([...$oldJson, 'stock_quantity' => 0, 'is_in_stock' => false]);
    });

    it('removes the image with null', function () {
        $productItem = ProductItem::factory()->create(['image_url' => 'https://example.com/a.jpg']);

        $this->patchJson("/v1/admin/products/{$productItem->id}", ['image_url' => null])->assertOk()->assertJsonPath('image_url', null);
    });

    it('accepts its own SKU but not another product\'s', function () {
        [$firstProduct, $secondProduct] = ProductItem::factory()->count(2)->create();

        $this->patchJson("/v1/admin/products/{$firstProduct->id}", ['sku' => $firstProduct->sku])->assertOk();
        $this->patchJson("/v1/admin/products/{$firstProduct->id}", ['sku' => $secondProduct->sku])
            ->assertUnprocessable()->assertJsonPath('errors.0.code', 'already_taken');
    });
});

it('deletes a product everywhere, but keeps the row', function () {
    $productItem = ProductItem::factory()->create();

    $this->deleteJson("/v1/admin/products/{$productItem->id}")->assertNoContent();
    $this->getJson("/v1/admin/products/{$productItem->id}")->assertNotFound();
    $this->getJson("/v1/products/{$productItem->id}")->assertNotFound();
    $this->getJson('/v1/admin/products')->assertJsonCount(0, 'items');
    $this->deleteJson("/v1/admin/products/{$productItem->id}")->assertNotFound();
    $this->assertSoftDeleted($productItem);
});

describe('GET /v1/admin/products', function () {
    beforeEach(function () {
        ProductItem::factory()->withListing(['name' => 'Bàn', 'price' => 300])->create(['sku' => 'A-1', 'stock_quantity' => 5]);
        $abroadProduct = ProductItem::factory()->withListing(['name' => 'Ghế', 'price' => 100])->create(['sku' => 'B-1', 'stock_quantity' => 1]);
        ProductListing::factory()->for($abroadProduct)->create(['name' => 'Chair', 'price' => 1999]);
        $hiddenProduct = ProductItem::factory()->asInactive()->withListing(['name' => 'An', 'price' => 200])->create(['sku' => 'B-2', 'stock_quantity' => 3]);
        ProductListing::factory()->for($hiddenProduct)->asInactive()->create(['name' => 'Desk', 'price' => 999]);
    });

    it('filters, searches, sorts and counts', function (string $queryText, array $skuItems) {
        $this->getJson("/v1/admin/products?include_total=true&{$queryText}")->assertOk()
            ->assertJsonPath('items.*.sku', $skuItems)->assertJsonPath('total_count', count($skuItems));
    })->with([
        'offered in vn' => ['market=vn&filter[is_offered]=true&sort=price', ['B-1', 'A-1']],
        'not offered in intl' => ['market=intl&filter[is_offered]=false&sort=stock_quantity', ['B-2', 'A-1']],
        'by stock' => ['sort=-stock_quantity', ['A-1', 'B-2', 'B-1']],
        'by price in vn' => ['market=vn&sort=price', ['B-1', 'B-2', 'A-1']],
        'by price in intl, first those without one' => ['market=intl&sort=price', ['A-1', 'B-2', 'B-1']],
        'by name in vn' => ['market=vn&sort=name', ['B-2', 'A-1', 'B-1']],
        'SKU' => ['q=b-&sort=stock_quantity', ['B-1', 'B-2']],
        'a name of any market' => ['q=chair', ['B-1']],
        'a market changes nothing by itself' => ['market=intl&sort=stock_quantity', ['B-1', 'B-2', 'A-1']],
    ]);

    it('does not find a listing that was removed', function () {
        ProductListing::query()->where('name', 'Chair')->sole()->delete();

        $this->getJson('/v1/admin/products?q=chair')->assertJsonCount(0, 'items');
        $this->getJson('/v1/admin/products?q=B-1')->assertJsonPath('items.0.listings.*.market_code', ['vn']);
    });

    it('needs a market for what is different in each', function (string $queryText, string $fieldPath, string $errorCode) {
        $this->getJson("/v1/admin/products?{$queryText}")->assertBadRequest()
            ->assertJsonPath('errors.0.field', $fieldPath)->assertJsonPath('errors.0.code', $errorCode);
    })->with([
        ['sort=price', 'market', 'required'],
        ['sort=-created_at,-name', 'market', 'required'],
        ['filter[is_offered]=true', 'market', 'required'],
        ['market=fr', 'market', 'invalid_value'],
        ['market=', 'market', 'invalid_value'],
        ['market[]=vn', 'market', 'invalid_value'],
        ['market=vn&filter[is_offered]=maybe', 'filter[is_offered]', 'invalid_value'],
        ['filter[is_active]=true', 'filter[is_active]', 'not_filterable'],
    ]);

    it('refuses the cursor of another market', function () {
        $nextCursor = $this->getJson('/v1/admin/products?market=vn&sort=price&limit=1')->json('next_cursor');

        $this->getJson("/v1/admin/products?market=vn&sort=price&limit=1&cursor={$nextCursor}")->assertOk();
        $this->getJson("/v1/admin/products?market=intl&sort=price&limit=1&cursor={$nextCursor}")->assertBadRequest();
    });
});

describe('the change log', function () {
    it('records who changed what', function () {
        $productItem = ProductItem::factory()->create(['sku' => 'PHN-1', 'stock_quantity' => 5]);

        $this->patchJson("/v1/admin/products/{$productItem->id}", ['stock_quantity' => 7])->assertOk();

        $adminChange = AdminChange::query()->sole();
        expect(readLastChange())->toEqual(['product.updated', ['stock_quantity' => ['old' => 5, 'new' => 7]]]);
        expect($adminChange)
            ->admin_id->toBe(auth()->id())
            ->target_id->toBe($productItem->id)
            ->target_label->toBe('PHN-1')
            ->ip_address->toBe('127.0.0.1')
            ->trace_id->toHaveLength(32);
    });

    it('records a new and a deleted product, with its price in each market', function () {
        $listingRows = [makeListingRow(['price' => 100]), makeListingRow(['market_code' => 'intl', 'price' => 5, 'currency' => 'USD'])];
        $productId = $this->postJson('/v1/admin/products', makeProductBody(['listings' => $listingRows]))->assertCreated()->json('id');
        expect(readLastChange())->{0}->toBe('product.created')->{1}->toMatchArray(['price.vn' => ['old' => null, 'new' => 100], 'price.intl' => ['old' => null, 'new' => 5]]);

        $this->deleteJson("/v1/admin/products/{$productId}")->assertNoContent();
        expect(readLastChange())->{0}->toBe('product.deleted')->{1}->toMatchArray(['price.vn' => ['old' => 100, 'new' => null], 'price.intl' => ['old' => 5, 'new' => null]]);

        $this->getJson("/v1/admin/changes?filter[target_id]={$productId}")->assertJsonPath('items.*.action', ['product.deleted', 'product.created']);
    });

    it('has no record when nothing changed or the change was refused', function () {
        $productItem = ProductItem::factory()->create(['stock_quantity' => 5]);

        $this->patchJson("/v1/admin/products/{$productItem->id}", ['stock_quantity' => 5])->assertOk();
        $this->patchJson("/v1/admin/products/{$productItem->id}", ['stock_quantity' => -1])->assertUnprocessable();
        $this->deleteJson('/v1/admin/products/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f')->assertNotFound();

        $this->assertDatabaseCount('admin_changes', 0);
    });

    it('takes the change back when the record cannot be saved', function (string $httpMethod, array $bodyMap) {
        $productItem = ProductItem::factory()->create(['stock_quantity' => 5]);
        Schema::drop('admin_changes');

        $this->json($httpMethod, "/v1/admin/products/{$productItem->id}", $bodyMap)->assertInternalServerError();

        expect($productItem->refresh())->stock_quantity->toBe(5)->deleted_at->toBeNull();
    })->with([['PATCH', ['stock_quantity' => 7]], ['DELETE', []]]);
});
