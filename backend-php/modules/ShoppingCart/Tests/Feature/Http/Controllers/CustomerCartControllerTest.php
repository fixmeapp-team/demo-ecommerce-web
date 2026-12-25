<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ProductCatalog\Models\ProductListing;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Accept-Language', 'en');
    $this->currentUser = UserAccount::factory()->create();
    $this->actingAs($this->currentUser, 'sanctum');
});

it('needs a token', function (string $httpMethod, string $urlPath) {
    $this->app['auth']->forgetGuards();

    $this->json($httpMethod, $urlPath)->assertUnauthorized()->assertJsonPath('code', 'unauthenticated');
})->with([
    ['GET', '/v1/me/cart'],
    ['DELETE', '/v1/me/cart'],
    ['POST', '/v1/me/cart/items'],
    ['PATCH', '/v1/me/cart/items/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f'],
    ['DELETE', '/v1/me/cart/items/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f'],
]);

it('is empty for a new customer, without saving anything', function () {
    $this->getJson('/v1/me/cart')
        ->assertOk()
        ->assertExactJson(['market_code' => 'vn', 'items' => [], 'item_count' => 0, 'currency' => 'VND', 'subtotal' => 0, 'total' => 0]);

    $this->assertDatabaseCount('carts', 0);
});

describe('POST /v1/me/cart/items', function () {
    it('adds products and computes the totals', function () {
        $firstProduct = ProductItem::factory()->withListing(['price' => 100_000])->create();
        $secondProduct = ProductItem::factory()->withListing(['price' => 30_000])->create();

        $this->postJson('/v1/me/cart/items', ['product_id' => $firstProduct->id, 'quantity' => 2])->assertOk();
        $this->postJson('/v1/me/cart/items', ['product_id' => $secondProduct->id])
            ->assertOk()
            ->assertExactJsonStructure([
                'items' => ['*' => [
                    'id', 'product_id', 'product' => ['id', 'sku', 'name', 'image_url'], 'quantity', 'unit_price',
                    'line_total', 'is_available', 'available_quantity', 'created_at',
                ]],
                'market_code', 'item_count', 'currency', 'subtotal', 'total',
            ])
            ->assertJsonPath('items.*.product_id', [$firstProduct->id, $secondProduct->id])
            ->assertJsonPath('items.*.quantity', [2, 1])
            ->assertJsonPath('items.*.line_total', [200_000, 30_000])
            ->assertJsonPath('items.0.product.sku', $firstProduct->sku)
            ->assertJsonPath('item_count', 3)
            ->assertJsonPath('subtotal', 230_000)
            ->assertJsonPath('total', 230_000);
    });

    it('adds to the quantity of a product that is already there', function () {
        $productItem = ProductItem::factory()->create();

        $this->postJson('/v1/me/cart/items', ['product_id' => $productItem->id, 'quantity' => 2])->assertOk();
        $this->postJson('/v1/me/cart/items', ['product_id' => $productItem->id, 'quantity' => 1])
            ->assertOk()->assertJsonCount(1, 'items')->assertJsonPath('items.0.quantity', 3);
    });

    it('accepts quantities from 1 to 99', function (mixed $itemQuantity, ?string $errorCode) {
        $productItem = ProductItem::factory()->create(['stock_quantity' => 100]);
        $testResponse = $this->postJson('/v1/me/cart/items', ['product_id' => $productItem->id, 'quantity' => $itemQuantity]);

        if ($errorCode === null) {
            $testResponse->assertOk()->assertJsonPath('items.0.quantity', $itemQuantity);
        } else {
            $testResponse->assertUnprocessable()->assertJsonPath('errors.0.field', 'quantity')->assertJsonPath('errors.0.code', $errorCode);
        }
    })->with([
        [1, null],
        [99, null],
        [0, 'out_of_range'],
        [100, 'out_of_range'],
        [-1, 'out_of_range'],
        [1.5, 'invalid_type'],
        [null, 'required'],
    ]);

    it('refuses more than 99 after adding to an existing item', function () {
        $productItem = ProductItem::factory()->create();

        $this->postJson('/v1/me/cart/items', ['product_id' => $productItem->id, 'quantity' => 98])->assertOk();
        $this->postJson('/v1/me/cart/items', ['product_id' => $productItem->id, 'quantity' => 2])
            ->assertUnprocessable()
            ->assertJsonPath('code', 'validation_failed')
            ->assertJsonPath('errors.0.field', 'quantity')
            ->assertJsonPath('errors.0.code', 'out_of_range')
            ->assertJsonPath('errors.0.message', 'The quantity field must be between 1 and 99.');
        $this->getJson('/v1/me/cart')->assertJsonPath('items.0.quantity', 98);
    });

    it('refuses products that cannot be ordered', function (?string $factoryState, string $errorCode) {
        $productId = match ($factoryState) {
            null => '01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f',
            default => ProductItem::factory()->{$factoryState}()->create()->id,
        };

        $this->postJson('/v1/me/cart/items', ['product_id' => $productId])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'product_id')
            ->assertJsonPath('errors.0.code', $errorCode);
    })->with([
        'unknown' => [null, 'not_found'],
        'inactive' => ['asInactive', 'not_found'],
        'out of stock' => ['asOutOfStock', 'out_of_stock'],
    ]);

    it('accepts more than is in stock, and says how many are available', function () {
        $productItem = ProductItem::factory()->create(['stock_quantity' => 3]);

        $this->postJson('/v1/me/cart/items', ['product_id' => $productItem->id, 'quantity' => 5])
            ->assertOk()
            ->assertJsonPath('items.0.quantity', 5)
            ->assertJsonPath('items.0.is_available', true)
            ->assertJsonPath('items.0.available_quantity', 3);
    });

    it('refuses a 51st product', function () {
        $productItems = ProductItem::factory()->count(51)->for(ProductCategory::factory())->create();

        foreach ($productItems->take(50) as $productItem) {
            $this->postJson('/v1/me/cart/items', ['product_id' => $productItem->id])->assertOk();
        }

        $this->postJson('/v1/me/cart/items', ['product_id' => $productItems->last()->id])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'items')
            ->assertJsonPath('errors.0.code', 'too_many_items');
        // More of a product that is already there is still fine.
        $this->postJson('/v1/me/cart/items', ['product_id' => $productItems->first()->id])->assertOk()->assertJsonCount(50, 'items');
    });
});

it('changes, removes and empties', function () {
    [$firstProduct, $secondProduct] = ProductItem::factory()->count(2)->withListing(['price' => 1000])->create();
    $this->postJson('/v1/me/cart/items', ['product_id' => $firstProduct->id]);
    [$firstItemId, $secondItemId] = $this->postJson('/v1/me/cart/items', ['product_id' => $secondProduct->id])->json('items.*.id');

    $this->patchJson("/v1/me/cart/items/{$firstItemId}", ['quantity' => 4])
        ->assertOk()->assertJsonPath('items.*.quantity', [4, 1])->assertJsonPath('total', 5000);
    $this->patchJson("/v1/me/cart/items/{$firstItemId}", ['quantity' => 0])
        ->assertUnprocessable()->assertJsonPath('errors.0.code', 'out_of_range');
    $this->patchJson("/v1/me/cart/items/{$firstItemId}")->assertUnprocessable()->assertJsonPath('errors.0.code', 'required');
    $this->deleteJson("/v1/me/cart/items/{$firstItemId}")->assertOk()->assertJsonPath('items.*.id', [$secondItemId]);
    $this->deleteJson("/v1/me/cart/items/{$firstItemId}")->assertNotFound();
    $this->deleteJson('/v1/me/cart')->assertNoContent();
    $this->deleteJson('/v1/me/cart')->assertNoContent();
    $this->getJson('/v1/me/cart')->assertJsonPath('items', []);
});

it('never shows or changes another customer\'s cart', function () {
    $productItem = ProductItem::factory()->create();
    $otherItemId = $this->postJson('/v1/me/cart/items', ['product_id' => $productItem->id])->json('items.0.id');

    $this->actingAs(UserAccount::factory()->create(), 'sanctum');
    $this->getJson('/v1/me/cart')->assertJsonPath('items', []);
    $this->patchJson("/v1/me/cart/items/{$otherItemId}", ['quantity' => 9])->assertNotFound()->assertJsonPath('code', 'not_found');
    $this->deleteJson("/v1/me/cart/items/{$otherItemId}")->assertNotFound();
    $this->deleteJson('/v1/me/cart')->assertNoContent();

    $this->actingAs($this->currentUser, 'sanctum')->getJson('/v1/me/cart')->assertJsonPath('items.0.quantity', 1);
});

it('uses the current price, and flags products that can no longer be ordered', function () {
    $productItem = ProductItem::factory()->withListing(['price' => 1000])->create();
    $this->postJson('/v1/me/cart/items', ['product_id' => $productItem->id, 'quantity' => 2])->assertOk();

    $productItem->productListings()->update(['price' => 1500]);
    $this->getJson('/v1/me/cart')->assertJsonPath('items.0.unit_price', 1500)->assertJsonPath('total', 3000);

    $productItem->update(['stock_quantity' => 0]);
    $this->getJson('/v1/me/cart')
        ->assertJsonPath('items.0.is_available', false)->assertJsonPath('items.0.available_quantity', 0)
        ->assertJsonPath('items.0.line_total', 3000)->assertJsonPath('total', 0);

    $productItem->update(['stock_quantity' => 5]);
    $productItem->productListings()->update(['is_active' => false]);
    $this->getJson('/v1/me/cart')->assertJsonPath('items.0.is_available', false)->assertJsonPath('items.0.available_quantity', 0);

    $productItem->productListings()->update(['is_active' => true]);
    $productItem->delete();
    $this->getJson('/v1/me/cart')
        ->assertJsonPath('items.0.is_available', false)
        ->assertJsonPath('items.0.product.sku', $productItem->sku);
});

describe('in two markets', function () {
    beforeEach(function () {
        $this->soldInBoth = ProductItem::factory()->withListing(['price' => 490_000])->create();
        ProductListing::factory()->for($this->soldInBoth)->create(['name' => 'Speaker', 'price' => 1999]);
        $this->callCart = function (string $marketCode, string $httpMethod = 'GET', string $urlPath = '', array $requestBody = []) {
            $this->app->forgetScopedInstances();

            return $this->json($httpMethod, "/v1/me/cart{$urlPath}", $requestBody, ['X-Market' => $marketCode]);
        };
    });

    it('keeps a cart for each, with its own prices', function () {
        ($this->callCart)('vn', 'POST', '/items', ['product_id' => $this->soldInBoth->id, 'quantity' => 2])->assertOk();
        ($this->callCart)('intl', 'POST', '/items', ['product_id' => $this->soldInBoth->id])
            ->assertOk()
            ->assertHeader('Content-Market', 'intl')
            ->assertJsonPath('market_code', 'intl')
            ->assertJsonPath('currency', 'USD')
            ->assertJsonPath('items.0.product.name', 'Speaker')
            ->assertJsonPath('total', 1999);
        ($this->callCart)('vn')->assertJsonPath('currency', 'VND')->assertJsonPath('items.*.quantity', [2])->assertJsonPath('total', 980_000);

        $this->soldInBoth->productListings()->where('price', 1999)->update(['price' => 2499]);
        ($this->callCart)('intl')->assertJsonPath('total', 2499);
        ($this->callCart)('vn')->assertJsonPath('total', 980_000);

        ($this->callCart)('intl', 'DELETE')->assertNoContent();
        ($this->callCart)('vn')->assertJsonCount(1, 'items');
    });

    it('takes only products that are sold there', function () {
        $soldInVietnam = ProductItem::factory()->create();

        ($this->callCart)('intl', 'POST', '/items', ['product_id' => $soldInVietnam->id])
            ->assertUnprocessable()->assertJsonPath('errors.0.field', 'product_id')->assertJsonPath('errors.0.code', 'not_found');
    });

    it('does not find items of the other cart', function () {
        $itemId = ($this->callCart)('vn', 'POST', '/items', ['product_id' => $this->soldInBoth->id])->json('items.0.id');

        ($this->callCart)('intl', 'PATCH', "/items/{$itemId}", ['quantity' => 5])->assertNotFound();
        ($this->callCart)('intl', 'DELETE', "/items/{$itemId}")->assertNotFound();
        ($this->callCart)('vn')->assertJsonPath('items.*.quantity', [1]);
    });

    it('leaves what is no longer sold there out of the total', function () {
        ($this->callCart)('intl', 'POST', '/items', ['product_id' => $this->soldInBoth->id])->assertOk();
        $this->soldInBoth->productListings()->where('price', 1999)->sole()->delete();

        ($this->callCart)('intl')
            ->assertJsonPath('items.0.product.name', 'Speaker')
            ->assertJsonPath('items.0.is_available', false)
            ->assertJsonPath('total', 0);
    });

    it('refuses markets that do not exist', function () {
        ($this->callCart)('fr')->assertBadRequest()->assertJsonPath('code', 'unknown_market');
    });
});
