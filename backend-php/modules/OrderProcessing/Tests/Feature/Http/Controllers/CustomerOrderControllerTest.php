<?php

declare(strict_types=1);

use App\Models\Market;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Modules\OrderProcessing\Enums\OrderStatus;
use Modules\OrderProcessing\Models\SalesOrder;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ProductCatalog\Models\ProductListing;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Accept-Language', 'en');
    $this->currentUser = UserAccount::factory()->create();
    $this->actingAs($this->currentUser, 'sanctum');
});

function makeOrderBody(array $addressOverrideMap = []): array
{
    return ['shipping_address' => [
        'recipient_name' => 'Nguyễn Văn An',
        'phone' => '+84901234567',
        'address_line_1' => '12 Lý Tự Trọng',
        'city' => 'Hồ Chí Minh',
        'country_code' => 'VN',
        ...$addressOverrideMap,
    ]];
}

function placeTestOrder(?array $orderBody = null, ?string $idempotencyKey = null): TestResponse
{
    return test()->postJson('/v1/me/orders', $orderBody ?? makeOrderBody(), ['Idempotency-Key' => $idempotencyKey ?? (string) Str::uuid()]);
}

function addToCart(ProductItem $productItem, int $itemQuantity = 1): string
{
    return test()->postJson('/v1/me/cart/items', ['product_id' => $productItem->id, 'quantity' => $itemQuantity])
        ->assertOk()->json('items.*.id')[0];
}

it('needs a token', function (string $httpMethod, string $urlPath) {
    $this->app['auth']->forgetGuards();

    $this->json($httpMethod, $urlPath)->assertUnauthorized()->assertJsonPath('code', 'unauthenticated');
})->with([
    ['GET', '/v1/me/orders'],
    ['POST', '/v1/me/orders'],
    ['GET', '/v1/me/orders/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f'],
    ['POST', '/v1/me/orders/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f/pay'],
    ['POST', '/v1/me/orders/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f/cancel'],
]);

describe('POST /v1/me/orders', function () {
    it('turns the cart into an order', function () {
        $firstProduct = ProductItem::factory()->withListing(['price' => 100_000])->create(['stock_quantity' => 5]);
        $secondProduct = ProductItem::factory()->withListing(['price' => 30_000])->create(['stock_quantity' => 1]);
        addToCart($firstProduct, 2);
        addToCart($secondProduct);

        $orderJson = placeTestOrder([...makeOrderBody(), 'note' => 'Call first'])
            ->assertCreated()
            ->assertExactJsonStructure([
                'id', 'code', 'user_id', 'status', 'market_code', 'currency', 'subtotal', 'shipping_fee', 'total',
                'shipping_address' => ['recipient_name', 'phone', 'address_line_1', 'address_line_2', 'city', 'region', 'postal_code', 'country_code'],
                'note', 'paid_at', 'shipped_at', 'delivered_at', 'canceled_at',
                'items' => ['*' => ['id', 'product_id', 'sku', 'name', 'unit_price', 'quantity', 'line_total']],
                'created_at', 'updated_at',
            ])
            ->assertJsonPath('status', 'pending_payment')
            ->assertJsonPath('user_id', $this->currentUser->id)
            ->assertJsonPath('market_code', 'vn')
            ->assertJsonPath('currency', 'VND')
            ->assertJsonPath('subtotal', 230_000)
            ->assertJsonPath('shipping_fee', 0)
            ->assertJsonPath('total', 230_000)
            ->assertJsonPath('note', 'Call first')
            ->assertJsonPath('shipping_address.address_line_2', null)
            ->assertJsonPath('items.*.product_id', [$firstProduct->id, $secondProduct->id])
            ->assertJsonPath('items.*.line_total', [200_000, 30_000])
            ->assertJsonPath('code', 'ORD-'.now('UTC')->format('ym').'-0001')
            ->json();

        expect($firstProduct->refresh()->stock_quantity)->toBe(3)
            ->and($secondProduct->refresh()->stock_quantity)->toBe(0);
        $this->getJson('/v1/me/cart')->assertJsonPath('items', []);
        $this->getJson("/v1/me/orders/{$orderJson['id']}")->assertOk()->assertExactJson($orderJson);
    });

    it('refuses an empty cart', function () {
        placeTestOrder()
            ->assertUnprocessable()
            ->assertJsonPath('code', 'validation_failed')
            ->assertJsonPath('errors.0.field', 'cart')
            ->assertJsonPath('errors.0.code', 'empty');
    });

    it('names each wrong address field', function (array $addressOverrideMap, string $fieldPath, string $errorCode) {
        addToCart(ProductItem::factory()->create());

        placeTestOrder(makeOrderBody($addressOverrideMap))
            ->assertUnprocessable()
            ->assertJsonCount(1, 'errors')
            ->assertJsonPath('errors.0.field', $fieldPath)
            ->assertJsonPath('errors.0.code', $errorCode);
        $this->getJson('/v1/me/cart')->assertJsonCount(1, 'items');
    })->with([
        'no name' => [['recipient_name' => ''], 'shipping_address.recipient_name', 'required'],
        'no phone' => [['phone' => null], 'shipping_address.phone', 'required'],
        'local phone' => [['phone' => '0901234567'], 'shipping_address.phone', 'invalid_phone'],
        'no address line' => [['address_line_1' => null], 'shipping_address.address_line_1', 'required'],
        'no city' => [['city' => null], 'shipping_address.city', 'required'],
        'no country' => [['country_code' => null], 'shipping_address.country_code', 'required'],
        'another country' => [['country_code' => 'US', 'region' => 'CA', 'postal_code' => '94016'], 'shipping_address.country_code', 'not_supported'],
        'long postal code' => [['postal_code' => str_repeat('1', 21)], 'shipping_address.postal_code', 'too_long'],
        'long city' => [['city' => str_repeat('a', 101)], 'shipping_address.city', 'too_long'],
    ]);

    it('changes nothing when an item cannot be ordered', function (array $productChangeMap, array $listingChangeMap, string $errorCode, string $errorMessage) {
        $goodProduct = ProductItem::factory()->create(['stock_quantity' => 5]);
        $badProduct = ProductItem::factory()->create(['stock_quantity' => 5]);
        $badItemId = addToCart($badProduct, 3);
        addToCart($goodProduct);
        $badProduct->update($productChangeMap);
        $badProduct->productListings()->update($listingChangeMap);

        placeTestOrder()
            ->assertUnprocessable()
            ->assertJsonPath('code', 'validation_failed')
            ->assertJsonCount(1, 'errors')
            ->assertJsonPath('errors.0.field', "cart.items.{$badItemId}")
            ->assertJsonPath('errors.0.code', $errorCode)
            ->assertJsonPath('errors.0.message', $errorMessage);

        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('order_code_sequences', 0);
        expect($goodProduct->refresh()->stock_quantity)->toBe(5);
        $this->getJson('/v1/me/cart')->assertJsonCount(2, 'items');
    })->with([
        'less stock' => [['stock_quantity' => 2], [], 'out_of_stock', 'Only 2 left in stock.'],
        'no stock' => [['stock_quantity' => 0], [], 'out_of_stock', 'This product is out of stock.'],
        'inactive' => [[], ['is_active' => false], 'not_available', 'This product is no longer available.'],
    ]);

    it('places one order for a repeated request', function () {
        $productItem = ProductItem::factory()->create(['stock_quantity' => 5]);
        addToCart($productItem);

        $orderJson = placeTestOrder(idempotencyKey: 'click')->assertCreated()->json();
        placeTestOrder(idempotencyKey: 'click')->assertOk()->assertExactJson($orderJson);

        $this->assertDatabaseCount('orders', 1);
        expect($productItem->refresh()->stock_quantity)->toBe(4);
        $this->postJson('/v1/me/orders', makeOrderBody())->assertBadRequest();
    });

    it('accepts the same key again after a failure', function () {
        placeTestOrder(idempotencyKey: 'click')->assertUnprocessable();
        addToCart(ProductItem::factory()->create());
        placeTestOrder(idempotencyKey: 'click')->assertCreated();
    });

    it('keeps names and prices when the product changes or is deleted', function () {
        $productItem = ProductItem::factory()->withListing(['price' => 1000, 'name' => 'Loa'])->create();
        addToCart($productItem);
        $orderJson = placeTestOrder()->json();

        $productItem->update(['sku' => 'NEW']);
        $productItem->productListings()->update(['price' => 9999, 'name' => 'Khác']);
        $productItem->delete();

        $this->getJson("/v1/me/orders/{$orderJson['id']}")->assertOk()->assertExactJson($orderJson);
    });
});

describe('orders in another market', function () {
    beforeEach(function () {
        $this->productItem = ProductItem::factory()->withListing(['price' => 490_000, 'name' => 'Loa'])->create(['stock_quantity' => 5]);
        ProductListing::factory()->for($this->productItem)->create(['price' => 1999, 'name' => 'Speaker']);
        $this->sendTo = function (string $marketCode, string $httpMethod, string $urlPath, array $requestBody = [], ?string $idempotencyKey = null) {
            $this->app->forgetScopedInstances();

            return $this->json($httpMethod, $urlPath, $requestBody, ['X-Market' => $marketCode, 'Idempotency-Key' => $idempotencyKey ?? (string) Str::uuid()]);
        };
        $this->addressInUtah = ['city' => 'Provo', 'region' => 'UT', 'postal_code' => '84601', 'country_code' => 'US', 'phone' => '+18015550123'];
        ($this->sendTo)('intl', 'POST', '/v1/me/cart/items', ['product_id' => $this->productItem->id, 'quantity' => 2])->assertOk();
    });

    it('are placed, shown and paid in its currency, from any market', function () {
        ($this->sendTo)('vn', 'POST', '/v1/me/cart/items', ['product_id' => $this->productItem->id])->assertOk();
        $worldOrder = ($this->sendTo)('intl', 'POST', '/v1/me/orders', makeOrderBody($this->addressInUtah))
            ->assertCreated()
            ->assertHeader('Content-Market', 'intl')
            ->assertJsonPath('market_code', 'intl')
            ->assertJsonPath('currency', 'USD')
            ->assertJsonPath('total', 3998)
            ->assertJsonPath('items.0.name', 'Speaker')
            ->assertJsonPath('shipping_address.region', 'UT')
            ->assertJsonPath('shipping_address.postal_code', '84601')
            ->assertJsonPath('shipping_address.country_code', 'US')
            ->json();
        ($this->sendTo)('vn', 'POST', '/v1/me/orders', makeOrderBody())->assertCreated()->assertJsonPath('total', 490_000);

        ($this->sendTo)('vn', 'GET', '/v1/me/orders?sort=created_at')
            ->assertJsonPath('items.*.market_code', ['intl', 'vn'])->assertJsonPath('items.*.currency', ['USD', 'VND']);
        ($this->sendTo)('vn', 'POST', "/v1/me/orders/{$worldOrder['id']}/pay", ['payment_method' => 'fake_card'])
            ->assertOk()->assertJsonPath('status', 'paid')->assertJsonPath('currency', 'USD');
        ($this->sendTo)('vn', 'POST', "/v1/me/orders/{$worldOrder['id']}/cancel")->assertOk();
        expect($this->productItem->refresh()->stock_quantity)->toBe(4);
    });

    it('never change when the listing or the market does', function () {
        $orderJson = ($this->sendTo)('intl', 'POST', '/v1/me/orders', makeOrderBody($this->addressInUtah))->assertCreated()->json();
        $this->productItem->productListings()->update(['price' => 5, 'name' => 'Other']);
        Market::query()->where('code', 'intl')->update(['is_active' => false]);

        ($this->sendTo)('vn', 'GET', "/v1/me/orders/{$orderJson['id']}")->assertOk()->assertExactJson($orderJson);
    });

    it('check the address for its country', function (array $addressOverrideMap, ?string $fieldName, ?string $errorCode) {
        $testResponse = ($this->sendTo)('intl', 'POST', '/v1/me/orders', makeOrderBody([...$this->addressInUtah, ...$addressOverrideMap]));

        if ($fieldName === null) {
            $testResponse->assertCreated();
        } else {
            $testResponse->assertUnprocessable()->assertJsonCount(1, 'errors')
                ->assertJsonPath('errors.0.field', "shipping_address.{$fieldName}")->assertJsonPath('errors.0.code', $errorCode);
        }
    })->with([
        'complete' => [[], null, null],
        'long ZIP code' => [['postal_code' => '84601-1234'], null, null],
        'no state' => [['region' => null], 'region', 'required'],
        'no ZIP code' => [['postal_code' => ''], 'postal_code', 'required'],
        'wrong ZIP code' => [['postal_code' => '8460'], 'postal_code', 'invalid_format'],
        'Canadian postal code' => [['country_code' => 'CA', 'region' => 'ON', 'postal_code' => 'k1a 0b1'], null, null],
        'British postal code' => [['country_code' => 'GB', 'region' => null, 'postal_code' => 'SW1A 1AA'], null, null],
        'country without postal codes' => [['country_code' => 'HK', 'region' => null, 'postal_code' => null], null, null],
        'country with its own market' => [['country_code' => 'VN'], 'country_code', 'not_supported'],
        'no such country' => [['country_code' => 'ZZ'], 'country_code', 'not_supported'],
        'lowercase country' => [['country_code' => 'fr'], 'country_code', 'not_supported'],
        'country as a list' => [['country_code' => ['US']], 'country_code', 'invalid_type'],
    ]);

    it('are different requests, also with the same key', function () {
        ($this->sendTo)('vn', 'POST', '/v1/me/cart/items', ['product_id' => $this->productItem->id])->assertOk();
        $orderBody = makeOrderBody($this->addressInUtah);
        $orderId = ($this->sendTo)('intl', 'POST', '/v1/me/orders', $orderBody, 'click')->assertCreated()->json('id');

        ($this->sendTo)('vn', 'POST', '/v1/me/orders', $orderBody, 'click')->assertConflict()->assertJsonPath('code', 'idempotency_key_reused');
        ($this->sendTo)('intl', 'POST', '/v1/me/orders', $orderBody, 'click')->assertOk()->assertJsonPath('id', $orderId);
    });
});

describe('POST /v1/me/orders/{order_id}/pay', function () {
    it('pays an order once', function () {
        $orderId = SalesOrder::factory()->for($this->currentUser, 'customerAccount')->create()->id;

        $this->postJson("/v1/me/orders/{$orderId}/pay", ['payment_method' => 'fake_card'])
            ->assertOk()->assertJsonPath('status', 'paid')->assertJsonPath('paid_at', fn (?string $paidAt): bool => $paidAt !== null);
        $this->postJson("/v1/me/orders/{$orderId}/pay", ['payment_method' => 'fake_card'])
            ->assertConflict()
            ->assertJsonPath('code', 'invalid_state')
            ->assertJsonPath('title', 'This order cannot be paid now')
            ->assertJsonPath('detail', 'The order is already paid.');
    });

    it('repeats the answer for a repeated key', function () {
        $orderId = SalesOrder::factory()->for($this->currentUser, 'customerAccount')->create()->id;
        $headerMap = ['Idempotency-Key' => 'pay-1'];

        $paidJson = $this->postJson("/v1/me/orders/{$orderId}/pay", ['payment_method' => 'fake_card'], $headerMap)->assertOk()->json();
        $this->postJson("/v1/me/orders/{$orderId}/pay", ['payment_method' => 'fake_card'], $headerMap)->assertOk()->assertExactJson($paidJson);
    });

    it('leaves the order unpaid when the payment fails', function () {
        $salesOrder = SalesOrder::factory()->for($this->currentUser, 'customerAccount')->create();

        $this->postJson("/v1/me/orders/{$salesOrder->id}/pay", ['payment_method' => 'fake_card', 'test_outcome' => 'failed'])
            ->assertUnprocessable()->assertJsonPath('code', 'payment_failed');
        expect($salesOrder->refresh()->status)->toBe(OrderStatus::PendingPayment);
        $this->postJson("/v1/me/orders/{$salesOrder->id}/pay", ['payment_method' => 'fake_card'])->assertOk();
    });

    it('names each wrong field', function (array $requestBody, string $fieldPath, string $errorCode) {
        $orderId = SalesOrder::factory()->for($this->currentUser, 'customerAccount')->create()->id;

        $this->postJson("/v1/me/orders/{$orderId}/pay", $requestBody)
            ->assertUnprocessable()->assertJsonPath('errors.0.field', $fieldPath)->assertJsonPath('errors.0.code', $errorCode);
    })->with([
        [[], 'payment_method', 'required'],
        [['payment_method' => 'cash'], 'payment_method', 'not_supported'],
        [['payment_method' => 'fake_card', 'test_outcome' => 'maybe'], 'test_outcome', 'invalid_value'],
    ]);
});

it('cancels a pending or paid order and puts the stock back', function (OrderStatus $currentStatus, bool $isAllowed) {
    $productItem = ProductItem::factory()->create(['stock_quantity' => 1]);
    $salesOrder = SalesOrder::factory()->for($this->currentUser, 'customerAccount')->withProduct($productItem, 2)->create(['status' => $currentStatus]);

    $testResponse = $this->postJson("/v1/me/orders/{$salesOrder->id}/cancel");

    if ($isAllowed) {
        $testResponse->assertOk()->assertJsonPath('status', 'canceled')->assertJsonPath('canceled_at', fn (?string $canceledAt): bool => $canceledAt !== null);
    } else {
        $testResponse->assertConflict()->assertJsonPath('code', 'invalid_state');
    }

    expect($productItem->refresh()->stock_quantity)->toBe($isAllowed ? 3 : 1);
})->with([
    [OrderStatus::PendingPayment, true],
    [OrderStatus::Paid, true],
    [OrderStatus::Shipped, false],
    [OrderStatus::Delivered, false],
    [OrderStatus::Canceled, false],
]);

it('answers 404 for another customer\'s order', function () {
    $otherOrder = SalesOrder::factory()->create();

    $this->getJson("/v1/me/orders/{$otherOrder->id}")->assertNotFound()->assertJsonPath('code', 'not_found');
    $this->postJson("/v1/me/orders/{$otherOrder->id}/pay", ['payment_method' => 'fake_card'])->assertNotFound();
    $this->postJson("/v1/me/orders/{$otherOrder->id}/cancel")->assertNotFound();
    expect($otherOrder->refresh()->status)->toBe(OrderStatus::PendingPayment);
});

it('lists only the customer\'s own orders', function () {
    $orderFactory = SalesOrder::factory()->for($this->currentUser, 'customerAccount');
    $oldPaidOrder = $orderFactory->create(['status' => OrderStatus::Paid, 'created_at' => now()->subDays(2), 'total' => 5]);
    $newPaidOrder = $orderFactory->withProduct(ProductItem::factory()->create())->create(['status' => OrderStatus::Paid, 'created_at' => now()->subDay()]);
    $pendingOrder = $orderFactory->create(['total' => 9]);
    SalesOrder::factory()->create(['status' => OrderStatus::Paid]);

    $this->getJson('/v1/me/orders')->assertOk()
        ->assertJsonPath('items.*.id', [$pendingOrder->id, $newPaidOrder->id, $oldPaidOrder->id])
        ->assertJsonMissingPath('items.0.items');
    $firstPage = $this->getJson('/v1/me/orders?filter[status]=paid&sort=-created_at&limit=1&include=items&include_total=true')
        ->assertJsonPath('items.*.id', [$newPaidOrder->id])
        ->assertJsonCount(1, 'items.0.items')
        ->assertJsonPath('total_count', 2)
        ->assertJsonPath('has_more', true);
    $this->getJson('/v1/me/orders?filter[status]=paid&sort=-created_at&limit=1&cursor='.$firstPage->json('next_cursor'))
        ->assertJsonPath('items.*.id', [$oldPaidOrder->id])->assertJsonPath('has_more', false);
    $this->getJson('/v1/me/orders?sort=total')->assertJsonPath('items.0.id', $oldPaidOrder->id);
    $this->getJson('/v1/me/orders?filter[status]=lost')->assertBadRequest();
});

it('leaves the admin change log alone', function () {
    $salesOrder = SalesOrder::factory()->create(['status' => OrderStatus::PendingPayment]);

    $this->actingAs($salesOrder->customerAccount, 'sanctum')->postJson("/v1/me/orders/{$salesOrder->id}/cancel")->assertOk();

    $this->assertDatabaseCount('admin_changes', 0);
});

/**
 * The example of docs/architecture/markets.md: a market with a known language and currency is one more row.
 */
it('opens a new market without a change in the code', function () {
    DB::table('markets')->insert([
        'id' => (string) Str::uuid7(), 'code' => 'sg', 'name' => 'Singapore', 'locale' => 'en-SG', 'currency' => 'USD', 'country_code' => 'SG',
        'is_default' => false, 'is_active' => false, 'position' => 3, 'created_at' => now(), 'updated_at' => now(),
    ]);
    $productItem = ProductItem::factory()->create(['stock_quantity' => 5]);
    $marketHeader = ['X-Market' => 'sg'];

    // Prepared while it is closed, then opened.
    useAdminSession();
    $this->putJson("/v1/admin/products/{$productItem->id}/listings/sg", ['name' => 'Speaker', 'price' => 2999])->assertOk();
    $this->getJson('/v1/products', $marketHeader)->assertBadRequest();
    $this->patchJson('/v1/admin/markets/sg', ['is_active' => true])->assertOk();

    app()->forgetScopedInstances();
    $this->getJson("/v1/products/{$productItem->id}", $marketHeader)->assertOk()->assertJson(['name' => 'Speaker', 'price' => 2999, 'currency' => 'USD']);

    $this->actingAs($this->currentUser, 'sanctum');
    $this->postJson('/v1/me/cart/items', ['product_id' => $productItem->id], $marketHeader)->assertOk();
    $shippingAddress = [
        'recipient_name' => 'Mei Tan', 'phone' => '+6581234567', 'address_line_1' => '1 Orchard Lane',
        'city' => 'Singapore', 'postal_code' => '238823', 'country_code' => 'SG',
    ];
    $placeOrder = fn (string $marketCode) => $this->postJson('/v1/me/orders', ['shipping_address' => $shippingAddress], ['X-Market' => $marketCode, 'Idempotency-Key' => (string) Str::uuid7()]);

    $placeOrder('sg')->assertCreated()->assertJson(['market_code' => 'sg', 'currency' => 'USD', 'total' => 2999]);
    app()->forgetScopedInstances();
    // The country has its own market now.
    $placeOrder('intl')->assertUnprocessable()->assertJsonPath('errors.0.field', 'shipping_address.country_code');
});
