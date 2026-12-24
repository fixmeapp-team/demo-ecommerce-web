<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\OrderProcessing\Enums\CancelSource;
use Modules\OrderProcessing\Enums\OrderStatus;
use Modules\OrderProcessing\Exceptions\InvalidOrderStateException;
use Modules\OrderProcessing\Models\SalesOrder;
use Modules\OrderProcessing\Services\OrderStatusTransition;

uses(RefreshDatabase::class);

it('cancels only in the statuses each source may cancel', function (CancelSource $cancelSource, array $allowedStatusItems) {
    foreach (OrderStatus::cases() as $currentStatus) {
        $salesOrder = SalesOrder::factory()->create(['status' => $currentStatus]);
        $isCanceled = true;

        try {
            app(OrderStatusTransition::class)->markCanceled($salesOrder, $cancelSource);
        } catch (InvalidOrderStateException) {
            $isCanceled = false;
        }

        expect($isCanceled)->toBe(in_array($currentStatus, $allowedStatusItems, true), $currentStatus->value)
            ->and($salesOrder->refresh()->status)->toBe($isCanceled ? OrderStatus::Canceled : $currentStatus)
            ->and($salesOrder->canceled_at !== null)->toBe($isCanceled);
    }
})->with([
    'customer' => [CancelSource::Customer, [OrderStatus::PendingPayment, OrderStatus::Paid]],
    'admin' => [CancelSource::Admin, [OrderStatus::PendingPayment, OrderStatus::Paid, OrderStatus::Shipped]],
    'payment timeout' => [CancelSource::PaymentTimeout, [OrderStatus::PendingPayment]],
]);

it('pays only an order that waits for payment', function (OrderStatus $currentStatus) {
    $salesOrder = SalesOrder::factory()->create(['status' => $currentStatus]);

    if ($currentStatus !== OrderStatus::PendingPayment) {
        $this->expectException(InvalidOrderStateException::class);
    }

    app(OrderStatusTransition::class)->markPaid($salesOrder);

    expect($salesOrder->refresh()->status)->toBe(OrderStatus::Paid)->and($salesOrder->paid_at)->not->toBeNull();
})->with(OrderStatus::cases());
