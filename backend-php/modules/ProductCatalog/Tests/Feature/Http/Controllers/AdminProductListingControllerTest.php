<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ProductCatalog\Models\ProductListing;

uses(RefreshDatabase::class);

const LISTING_BODY = ['name' => 'Speaker', 'description' => 'A small one.', 'price' => 1999, 'currency' => 'USD', 'is_active' => true];

beforeEach(function () {
    $this->withHeader('Accept-Language', 'en');
    useAdminSession();
    $this->productItem = ProductItem::factory()->withListing(['name' => 'Loa', 'price' => 490_000])->create(['updated_at' => now()->subDay()]);
    $this->productPath = "/v1/admin/products/{$this->productItem->id}";
});

it('is for admins only', function (string $httpMethod) {
    expectAdminsOnly($httpMethod, "{$this->productPath}/listings/intl");
})->with(['PUT', 'DELETE']);

it('offers a product in another market, and leaves the first alone', function () {
    $this->putJson("{$this->productPath}/listings/intl", LISTING_BODY)->assertOk()
        ->assertExactJsonStructure(['market_code', 'name', 'description', 'price', 'currency', 'is_active', 'created_at', 'updated_at'])
        ->assertJson([...LISTING_BODY, 'market_code' => 'intl']);

    $this->getJson($this->productPath)->assertJsonPath('listings.*.name', ['Loa', 'Speaker'])->assertJsonPath('listings.*.price', [490_000, 1999]);
    $this->getJson("/v1/products/{$this->productItem->id}", ['X-Market' => 'intl'])->assertJsonPath('name', 'Speaker')->assertJsonPath('currency', 'USD');
    expect($this->productItem->refresh()->updated_at->isToday())->toBeTrue();
});

it('replaces the whole listing', function () {
    ProductListing::factory()->for($this->productItem)->asInactive()->create(['description' => 'Old']);

    $this->putJson("{$this->productPath}/listings/intl", ['name' => 'Speaker', 'price' => 1])->assertOk()
        ->assertJson(['name' => 'Speaker', 'description' => null, 'price' => 1, 'is_active' => true]);
    $this->assertDatabaseCount('product_listings', 2);
});

it('names each wrong field, and changes nothing', function (array $overrideMap, string $fieldPath, string $errorCode) {
    $this->putJson("{$this->productPath}/listings/intl", [...LISTING_BODY, ...$overrideMap])->assertUnprocessable()
        ->assertJsonCount(1, 'errors')->assertJsonPath('errors.0.field', $fieldPath)->assertJsonPath('errors.0.code', $errorCode);
    $this->assertDatabaseCount('product_listings', 1);
})->with([
    [['name' => ''], 'name', 'required'],
    [['price' => null], 'price', 'required'],
    [['price' => -1], 'price', 'out_of_range'],
    [['price' => 19.99], 'price', 'invalid_type'],
    [['price' => 1_000_000_000_001], 'price', 'out_of_range'],
    [['currency' => 'VND'], 'currency', 'not_supported'],
    [['description' => str_repeat('a', 2001)], 'description', 'too_long'],
    [['is_active' => 1], 'is_active', 'invalid_type'],
]);

it('knows only markets and products that exist', function (string $httpMethod) {
    $this->json($httpMethod, "{$this->productPath}/listings/fr", LISTING_BODY)->assertNotFound();
    $this->json($httpMethod, "{$this->productPath}/listings/VN", LISTING_BODY)->assertNotFound();
    $this->json($httpMethod, '/v1/admin/products/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f/listings/intl', LISTING_BODY)->assertNotFound();
    $this->productItem->delete();
    $this->json($httpMethod, "{$this->productPath}/listings/intl", LISTING_BODY)->assertNotFound();
})->with(['PUT', 'DELETE']);

it('ends the sale in one market, and starts it again', function () {
    $listingId = ProductListing::factory()->for($this->productItem)->create()->id;

    $this->deleteJson("{$this->productPath}/listings/intl")->assertNoContent();
    $this->deleteJson("{$this->productPath}/listings/intl")->assertNotFound();
    $this->getJson("/v1/products/{$this->productItem->id}", ['X-Market' => 'intl'])->assertNotFound();
    $this->getJson($this->productPath)->assertJsonPath('listings.*.market_code', ['vn']);

    $this->putJson("{$this->productPath}/listings/intl", LISTING_BODY)->assertOk();
    expect($this->productItem->productListings()->whereRelation('market', 'code', 'intl')->sole()->id)->toBe($listingId);
});

it('may leave a product that no market sells', function () {
    $this->deleteJson("{$this->productPath}/listings/vn")->assertNoContent();
    $this->getJson($this->productPath)->assertOk()->assertJsonPath('listings', []);
});

describe('the change log', function () {
    it('names the market of each value', function () {
        $listingPath = "{$this->productPath}/listings/intl";
        $this->putJson($listingPath, LISTING_BODY)->assertOk();
        expect(readLastChange())->toEqual(['product.updated', [
            'name.intl' => ['old' => null, 'new' => 'Speaker'],
            'description.intl' => ['old' => null, 'new' => 'A small one.'],
            'price.intl' => ['old' => null, 'new' => 1999],
            'is_active.intl' => ['old' => null, 'new' => true],
        ]]);

        $this->putJson($listingPath, [...LISTING_BODY, 'price' => 2499])->assertOk();
        expect(readLastChange())->toEqual(['product.updated', ['price.intl' => ['old' => 1999, 'new' => 2499]]]);

        $this->putJson($listingPath, [...LISTING_BODY, 'price' => 2499])->assertOk();
        $this->assertDatabaseCount('admin_changes', 2);

        $this->deleteJson($listingPath)->assertNoContent();
        expect(readLastChange()[1]['price.intl'])->toBe(['old' => 2499, 'new' => null]);
    });

    it('takes the change back when the record cannot be saved', function () {
        Schema::drop('admin_changes');

        $this->putJson("{$this->productPath}/listings/intl", LISTING_BODY)->assertInternalServerError();
        $this->deleteJson("{$this->productPath}/listings/vn")->assertInternalServerError();

        expect(ProductListing::query()->sole()->name)->toBe('Loa');
    });
});
