<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\UserAccount\Models\AdminChange;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Accept-Language', 'en');
    $this->actingAs(UserAccount::factory()->asAdmin()->create(), 'sanctum');
});

function makeProductBody(array $overrideMap = []): array
{
    return [
        'category_id' => ProductCategory::factory()->create()->id,
        'sku' => 'PHN-0001',
        'name' => ['vi' => 'Điện thoại Mẫu A', 'en' => 'Sample Phone A'],
        'description' => ['vi' => 'Màn hình 6,1 inch.', 'en' => '6.1-inch screen.'],
        'price' => 5_990_000,
        'currency' => 'VND',
        'stock_quantity' => 25,
        'image_url' => 'https://example.com/images/phone-a.jpg',
        'is_active' => true,
        ...$overrideMap,
    ];
}

it('is for admins only', function (string $httpMethod, string $urlPath) {
    $this->actingAs(UserAccount::factory()->create(), 'sanctum')->json($httpMethod, $urlPath)->assertForbidden();

    $this->app['auth']->forgetGuards();
    $this->json($httpMethod, $urlPath)->assertUnauthorized();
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
                'id', 'category_id', 'sku', 'name', 'description', 'price', 'currency', 'is_in_stock', 'image_url',
                'created_at', 'updated_at', 'stock_quantity', 'is_active',
            ])
            ->assertJsonPath('price', 5_990_000)
            ->assertJsonPath('stock_quantity', 25)
            ->assertJsonPath('is_in_stock', true)
            ->json();

        $this->getJson("/v1/products/{$productJson['id']}")->assertOk()->assertJsonPath('sku', 'PHN-0001');
    });

    it('accepts a free product without optional fields', function () {
        $productBody = makeProductBody(['price' => 0]);
        unset($productBody['description'], $productBody['image_url'], $productBody['is_active']);

        $this->postJson('/v1/admin/products', $productBody)
            ->assertCreated()
            ->assertJsonPath('price', 0)
            ->assertJsonPath('description', null)
            ->assertJsonPath('image_url', null)
            ->assertJsonPath('is_active', true);
    });

    it('names each wrong field', function (array $overrideMap, string $fieldPath, string $errorCode) {
        $this->postJson('/v1/admin/products', makeProductBody($overrideMap))
            ->assertUnprocessable()
            ->assertJsonCount(1, 'errors')
            ->assertJsonPath('errors.0.field', $fieldPath)
            ->assertJsonPath('errors.0.code', $errorCode);

        $this->assertDatabaseCount('products', 0);
    })->with([
        'no Vietnamese name' => [['name' => ['en' => 'Phone']], 'name', 'missing_default_language'],
        'no Vietnamese description' => [['description' => ['en' => 'Phone']], 'description', 'missing_default_language'],
        'negative price' => [['price' => -1], 'price', 'out_of_range'],
        'huge price' => [['price' => 1_000_000_000_001], 'price', 'out_of_range'],
        'decimal price' => [['price' => 99.5], 'price', 'invalid_type'],
        'price as text' => [['price' => '100'], 'price', 'invalid_type'],
        'negative stock' => [['stock_quantity' => -1], 'stock_quantity', 'out_of_range'],
        'stock too large for the column' => [['stock_quantity' => 2_147_483_648], 'stock_quantity', 'out_of_range'],
        'unknown category' => [['category_id' => '01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f'], 'category_id', 'not_found'],
        'another currency' => [['currency' => 'USD'], 'currency', 'not_supported'],
        'no currency' => [['currency' => null], 'currency', 'required'],
        'image that is not a URL' => [['image_url' => 'phone.jpg'], 'image_url', 'invalid_url'],
        'script URL' => [['image_url' => 'javascript:alert(1)'], 'image_url', 'invalid_url'],
        'long SKU' => [['sku' => str_repeat('A', 65)], 'sku', 'too_long'],
        'active as text' => [['is_active' => 'yes'], 'is_active', 'invalid_type'],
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
    it('changes only the fields sent', function () {
        $productItem = ProductItem::factory()->create(['price' => 100, 'stock_quantity' => 5]);
        $oldJson = $this->getJson("/v1/admin/products/{$productItem->id}")->json();

        $newJson = $this->patchJson("/v1/admin/products/{$productItem->id}", ['price' => 200])->assertOk()->json();

        unset($oldJson['updated_at'], $newJson['updated_at']);
        expect($newJson)->toEqual([...$oldJson, 'price' => 200]);
    });

    it('sets the stock and the texts of one language', function () {
        $productItem = ProductItem::factory()->create(['name' => ['vi' => 'Loa', 'en' => 'Speaker']]);

        $this->patchJson("/v1/admin/products/{$productItem->id}", ['stock_quantity' => 0, 'name' => ['vi' => 'Loa mới']])
            ->assertOk()
            ->assertJsonPath('is_in_stock', false)
            ->assertJsonPath('name.vi', 'Loa mới')
            ->assertJsonPath('name.en', 'Speaker');
    });

    it('needs Vietnamese when a first description is added', function () {
        $productItem = ProductItem::factory()->create(['description' => null]);

        $this->patchJson("/v1/admin/products/{$productItem->id}", ['description' => ['en' => 'Loud']])
            ->assertUnprocessable()->assertJsonPath('errors.0.code', 'missing_default_language');
        $this->patchJson("/v1/admin/products/{$productItem->id}", ['description' => ['vi' => 'To']])
            ->assertOk()->assertJsonPath('description.vi', 'To');
    });

    it('removes the image with null', function () {
        $productItem = ProductItem::factory()->create(['image_url' => 'https://example.com/a.jpg']);

        $this->patchJson("/v1/admin/products/{$productItem->id}", ['image_url' => null])->assertOk()->assertJsonPath('image_url', null);
    });

    it('hides a product from shoppers, not from admins', function () {
        $productItem = ProductItem::factory()->create();

        $this->patchJson("/v1/admin/products/{$productItem->id}", ['is_active' => false])->assertOk()->assertJsonPath('is_active', false);
        $this->getJson("/v1/products/{$productItem->id}")->assertNotFound();
        $this->getJson("/v1/admin/products/{$productItem->id}?include=category")
            ->assertOk()->assertJsonPath('category.id', $productItem->category_id);
        $this->getJson('/v1/admin/products')->assertJsonCount(1, 'items');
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

it('filters, searches, sorts and counts the admin list', function () {
    ProductItem::factory()->create(['sku' => 'A-1', 'stock_quantity' => 5]);
    ProductItem::factory()->create(['sku' => 'B-1', 'stock_quantity' => 1]);
    ProductItem::factory()->asInactive()->create(['sku' => 'B-2', 'stock_quantity' => 3]);

    $this->getJson('/v1/admin/products?filter[is_active]=false&include_total=true')
        ->assertOk()->assertJsonPath('items.*.sku', ['B-2'])->assertJsonPath('total_count', 1);
    $this->getJson('/v1/admin/products?sort=-stock_quantity')->assertJsonPath('items.*.sku', ['A-1', 'B-2', 'B-1']);
    $this->getJson('/v1/admin/products?q=b-&sort=stock_quantity&limit=1&include_total=true')
        ->assertJsonPath('items.*.sku', ['B-1'])->assertJsonPath('total_count', 2)->assertJsonPath('has_more', true);
    $this->getJson('/v1/admin/products?filter[is_active]=maybe')->assertBadRequest();
});

describe('the change log', function () {
    it('records who changed what', function () {
        $productItem = ProductItem::factory()->create(['sku' => 'PHN-1', 'price' => 100, 'name' => ['vi' => 'Cũ', 'en' => 'Old']]);

        $this->patchJson("/v1/admin/products/{$productItem->id}", ['price' => 200, 'name' => ['en' => 'New']])->assertOk();

        $adminChange = AdminChange::query()->sole();
        expect(readLastChange())->toEqual(['product.updated', [
            'name' => ['old' => ['vi' => 'Cũ', 'en' => 'Old'], 'new' => ['vi' => 'Cũ', 'en' => 'New']],
            'price' => ['old' => 100, 'new' => 200],
        ]]);
        expect($adminChange)
            ->admin_id->toBe(auth()->id())
            ->target_id->toBe($productItem->id)
            ->target_label->toBe('PHN-1')
            ->ip_address->toBe('127.0.0.1')
            ->trace_id->toHaveLength(32);
    });

    it('records a new and a deleted product', function () {
        $productId = $this->postJson('/v1/admin/products', makeProductBody(['price' => 100]))->assertCreated()->json('id');
        expect(readLastChange()[0])->toBe('product.created')->and(readLastChange()[1]['price'])->toBe(['old' => null, 'new' => 100]);

        $this->deleteJson("/v1/admin/products/{$productId}")->assertNoContent();
        expect(readLastChange()[0])->toBe('product.deleted')->and(readLastChange()[1]['price'])->toBe(['old' => 100, 'new' => null]);

        $this->getJson("/v1/admin/changes?filter[target_id]={$productId}")->assertJsonPath('items.*.action', ['product.deleted', 'product.created']);
    });

    it('has no record when nothing changed or the change was refused', function () {
        $productItem = ProductItem::factory()->create(['price' => 100, 'name' => ['vi' => 'Tên', 'en' => 'Name']]);

        $this->patchJson("/v1/admin/products/{$productItem->id}", ['price' => 100, 'name' => ['en' => 'Name', 'vi' => 'Tên']])->assertOk();
        $this->patchJson("/v1/admin/products/{$productItem->id}", ['price' => -1])->assertUnprocessable();
        $this->deleteJson('/v1/admin/products/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f')->assertNotFound();

        $this->assertDatabaseCount('admin_changes', 0);
    });

    it('takes the change back when the record cannot be saved', function (string $httpMethod, array $bodyMap) {
        $productItem = ProductItem::factory()->create(['price' => 100]);
        Schema::drop('admin_changes');

        $this->json($httpMethod, "/v1/admin/products/{$productItem->id}", $bodyMap)->assertInternalServerError();

        expect($productItem->refresh())->price->toBe(100)->deleted_at->toBeNull();
    })->with([['PATCH', ['price' => 200]], ['DELETE', []]]);
});
