<?php

declare(strict_types=1);

use App\Models\Market;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\OrderProcessing\Enums\OrderStatus;
use Modules\OrderProcessing\Models\SalesOrder;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Accept-Language', 'en');
    useAdminSession();
});

it('is for admins only', function (string $httpMethod, string $urlSuffix) {
    $salesOrder = SalesOrder::factory()->create(['status' => OrderStatus::Paid]);
    $urlPath = '/v1/admin/orders'.str_replace('{id}', $salesOrder->id, $urlSuffix);

    // Not even the customer who placed the order.
    expectAdminsOnly($httpMethod, $urlPath, $salesOrder->customerAccount);

    expect($salesOrder->refresh()->status)->toBe(OrderStatus::Paid);
})->with([['GET', ''], ['GET', '/{id}'], ['POST', '/{id}/ship'], ['POST', '/{id}/deliver'], ['POST', '/{id}/cancel']]);

describe('GET /v1/admin/orders', function () {
    beforeEach(function () {
        $this->firstCustomer = UserAccount::factory()->create([
            'first_name' => 'An', 'middle_name' => 'Văn', 'last_name' => 'Nguyễn',
            'email' => 'an.nguyen@example.com', 'phone' => '+84901234567', 'phone_country_code' => 'VN',
        ]);
        $this->secondCustomer = UserAccount::factory()->create(['email' => 'binh@example.com']);
        $makeOrder = fn (UserAccount $customerAccount, string $orderCode, OrderStatus $currentStatus, string $createdAt, int $orderTotal): SalesOrder => SalesOrder::factory()
            ->for($customerAccount, 'customerAccount')
            ->withProduct(ProductItem::factory()->withListing(['price' => $orderTotal])->create())
            ->create(['code' => $orderCode, 'status' => $currentStatus, 'created_at' => $createdAt]);
        $makeOrder($this->firstCustomer, 'ORD-2612-0001', OrderStatus::Paid, '2026-12-01 10:00:00', 300);
        $makeOrder($this->secondCustomer, 'ORD-2612-0002', OrderStatus::Shipped, '2026-12-02 10:00:00', 100);
        $makeOrder($this->firstCustomer, 'ORD-2612-0003', OrderStatus::PendingPayment, '2026-12-03 10:00:00', 200);
    });

    it('lists, filters, searches and sorts', function (string $queryText, array $expectedNumberItems) {
        $queryText = strtr($queryText, ['{first}' => $this->firstCustomer->id]);

        $this->getJson("/v1/admin/orders?{$queryText}")
            ->assertOk()
            ->assertJsonPath('items.*.code', array_map(fn (int $orderNumber): string => "ORD-2612-000{$orderNumber}", $expectedNumberItems));
    })->with([
        'no filter' => ['', [3, 2, 1]],
        'one status' => ['filter[status]=paid', [1]],
        'any of two statuses' => ['filter[status]=paid,shipped', [2, 1]],
        'customer' => ['filter[user_id]={first}', [3, 1]],
        'from a time, included' => ['filter[created_at][gte]=2026-12-02T10:00:00Z', [3, 2]],
        'until a time, included' => ['filter[created_at][lte]=2026-12-02T17:00:00%2B07:00', [2, 1]],
        'time range' => ['filter[created_at][gte]=2026-12-02T00:00:00Z&filter[created_at][lte]=2026-12-02T23:59:59Z', [2]],
        'range that ends before it starts' => ['filter[created_at][gte]=2026-12-03T00:00:00Z&filter[created_at][lte]=2026-12-01T00:00:00Z', []],
        'far apart years' => ['filter[created_at][gte]=0001-01-01T00:00:00%2B07:00&filter[created_at][lte]=9999-12-31T23:59:59-07:00', [3, 2, 1]],
        'combined' => ['filter[user_id]={first}&filter[status]=paid', [1]],
        'search by code' => ['q=2612-0002', [2]],
        'search by email' => ['q=AN.NGUYEN', [3, 1]],
        'search without a match' => ['q=nobody', []],
        'search and filter' => ['q=an.nguyen&filter[status]=shipped', []],
        'sort by total' => ['market=vn&sort=total', [2, 3, 1]],
        'market without orders' => ['market=intl', []],
    ]);

    it('needs a market to compare totals, and shows one market at a time', function () {
        $worldMarket = Market::query()->where('code', 'intl')->sole();
        SalesOrder::factory()->for($worldMarket)->create(['code' => 'ORD-2612-0009', 'currency' => 'USD', 'total' => 1999]);

        $this->getJson('/v1/admin/orders?sort=-total')->assertBadRequest()->assertJsonPath('errors.0.field', 'market')->assertJsonPath('errors.0.code', 'required');
        $this->getJson('/v1/admin/orders?sort=-total&market=intl')->assertOk()->assertJsonPath('items.*.code', ['ORD-2612-0009'])->assertJsonPath('items.0.currency', 'USD');
        $this->getJson('/v1/admin/orders')->assertJsonCount(4, 'items');
    });

    it('refuses unknown values', function (string $queryText) {
        $this->getJson("/v1/admin/orders?{$queryText}")->assertBadRequest()->assertJsonPath('code', 'bad_request');
    })->with(['filter[status]=lost', 'sort=total', 'market=fr', 'filter[user_id]=1', 'filter[created_at][gte]=yesterday', 'sort=code', 'include=payments']);

    it('embeds customers and items, and counts', function () {
        $this->getJson('/v1/admin/orders?include=customer,items&include_total=true&limit=2')
            ->assertOk()
            ->assertJsonPath('items.0.customer', [
                'id' => $this->firstCustomer->id,
                'first_name' => 'An',
                'middle_name' => 'Văn',
                'last_name' => 'Nguyễn',
                'email' => 'an.nguyen@example.com',
                'phone' => '+84901234567',
                'phone_country_code' => 'VN',
            ])
            ->assertJsonCount(1, 'items.0.items')
            ->assertJsonPath('total_count', 3)
            ->assertJsonPath('has_more', true);
        $this->getJson('/v1/admin/orders')->assertJsonMissingPath('items.0.customer')->assertJsonMissingPath('items.0.items');
    });
});

it('shows any order with its customer and items', function () {
    $salesOrder = SalesOrder::factory()->withProduct(ProductItem::factory()->create())->create();

    $this->getJson("/v1/admin/orders/{$salesOrder->id}")
        ->assertOk()
        ->assertJsonPath('customer.id', $salesOrder->user_id)
        ->assertJsonCount(1, 'items');
    $this->getJson('/v1/admin/orders/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f')->assertNotFound();
});

it('moves an order only along the allowed steps', function (string $orderAction, array $allowedStatusItems, OrderStatus $targetStatus, string $timestampField) {
    foreach (OrderStatus::cases() as $currentStatus) {
        $productItem = ProductItem::factory()->create(['stock_quantity' => 1]);
        $salesOrder = SalesOrder::factory()->withProduct($productItem, 2)->create(['status' => $currentStatus]);
        $isAllowed = in_array($currentStatus, $allowedStatusItems, true);

        $testResponse = $this->postJson("/v1/admin/orders/{$salesOrder->id}/{$orderAction}");

        if ($isAllowed) {
            $testResponse->assertOk()
                ->assertJsonPath('status', $targetStatus->value)
                ->assertJsonPath($timestampField, fn (?string $changedAt): bool => $changedAt !== null)
                ->assertJsonPath('customer.id', $salesOrder->user_id)
                ->assertJsonCount(1, 'items');
        } else {
            $testResponse->assertConflict()->assertJsonPath('code', 'invalid_state');
            expect($salesOrder->refresh()->status)->toBe($currentStatus);
        }

        expect($productItem->refresh()->stock_quantity)->toBe($isAllowed && $targetStatus === OrderStatus::Canceled ? 3 : 1);
    }
})->with([
    ['ship', [OrderStatus::Paid], OrderStatus::Shipped, 'shipped_at'],
    ['deliver', [OrderStatus::Shipped], OrderStatus::Delivered, 'delivered_at'],
    ['cancel', [OrderStatus::PendingPayment, OrderStatus::Paid, OrderStatus::Shipped], OrderStatus::Canceled, 'canceled_at'],
]);

it('says why a step is refused', function () {
    $salesOrder = SalesOrder::factory()->create(['status' => OrderStatus::Paid]);

    $this->postJson("/v1/admin/orders/{$salesOrder->id}/deliver")
        ->assertConflict()
        ->assertJsonPath('title', 'This order cannot be delivered now')
        ->assertJsonPath('detail', 'The order is not shipped yet.');
});

it('answers 404 for an unknown order', function (string $orderAction) {
    $this->postJson("/v1/admin/orders/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f/{$orderAction}")->assertNotFound();
})->with(['ship', 'deliver', 'cancel']);

it('records every change in the change log, once', function (OrderStatus $firstStatus, string $actionPath, string $actionName, string $newStatus) {
    $salesOrder = SalesOrder::factory()->create(['status' => $firstStatus]);

    $this->postJson("/v1/admin/orders/{$salesOrder->id}/{$actionPath}")->assertOk();
    $this->postJson("/v1/admin/orders/{$salesOrder->id}/{$actionPath}")->assertConflict();

    expect(readLastChange())->toBe([$actionName, ['status' => ['old' => $firstStatus->value, 'new' => $newStatus]]]);
    $this->assertDatabaseCount('admin_changes', 1);
})->with([
    [OrderStatus::Paid, 'ship', 'order.shipped', 'shipped'],
    [OrderStatus::Shipped, 'deliver', 'order.delivered', 'delivered'],
    [OrderStatus::Paid, 'cancel', 'order.canceled', 'canceled'],
]);
