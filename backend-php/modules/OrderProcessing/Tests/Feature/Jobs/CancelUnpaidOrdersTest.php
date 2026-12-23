<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\OrderProcessing\Enums\OrderStatus;
use Modules\OrderProcessing\Jobs\CancelUnpaidOrders;
use Modules\OrderProcessing\Models\SalesOrder;
use Modules\ProductCatalog\Models\ProductItem;

uses(RefreshDatabase::class);

it('cancels orders unpaid for 30 minutes and puts their stock back once', function () {
    $this->freezeSecond();
    $productItem = ProductItem::factory()->create(['stock_quantity' => 0]);
    $orderFactory = SalesOrder::factory()->withProduct($productItem, 2);
    $overdueOrder = $orderFactory->create(['created_at' => now()->subMinutes(30)]);
    $recentOrder = $orderFactory->create(['created_at' => now()->subMinutes(29)]);
    $paidOrder = $orderFactory->create(['created_at' => now()->subHour(), 'status' => OrderStatus::Paid]);

    CancelUnpaidOrders::dispatchSync();
    CancelUnpaidOrders::dispatchSync();

    expect($overdueOrder->refresh()->status)->toBe(OrderStatus::Canceled)
        ->and($overdueOrder->canceled_at)->not->toBeNull()
        ->and($recentOrder->refresh()->status)->toBe(OrderStatus::PendingPayment)
        ->and($paidOrder->refresh()->status)->toBe(OrderStatus::Paid)
        ->and($productItem->refresh()->stock_quantity)->toBe(2);
});
