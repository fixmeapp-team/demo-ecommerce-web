<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Services;

use Modules\OrderProcessing\Enums\CancelSource;
use Modules\OrderProcessing\Enums\OrderStatus;
use Modules\OrderProcessing\Exceptions\InvalidOrderStateException;
use Modules\OrderProcessing\Models\SalesOrder;

/**
 * The only place that knows which status may follow which, and that changes it:
 *
 *     pending_payment → paid → shipped → delivered
 *
 * "canceled" can follow pending_payment and paid (customer or admin), shipped
 * (admin only), or pending_payment alone when the payment never came.
 */
final class OrderStatusTransition
{
    /**
     * @throws InvalidOrderStateException
     */
    public function checkPayment(SalesOrder $salesOrder): void
    {
        $this->checkCurrentStatus($salesOrder, OrderStatus::Paid, [OrderStatus::PendingPayment]);
    }

    public function markPaid(SalesOrder $salesOrder): void
    {
        $this->checkPayment($salesOrder);
        $this->saveStatus($salesOrder, OrderStatus::Paid, 'paid_at');
    }

    public function markShipped(SalesOrder $salesOrder): void
    {
        $this->checkCurrentStatus($salesOrder, OrderStatus::Shipped, [OrderStatus::Paid]);
        $this->saveStatus($salesOrder, OrderStatus::Shipped, 'shipped_at');
    }

    public function markDelivered(SalesOrder $salesOrder): void
    {
        $this->checkCurrentStatus($salesOrder, OrderStatus::Delivered, [OrderStatus::Shipped]);
        $this->saveStatus($salesOrder, OrderStatus::Delivered, 'delivered_at');
    }

    public function markCanceled(SalesOrder $salesOrder, CancelSource $cancelSource): void
    {
        $this->checkCurrentStatus($salesOrder, OrderStatus::Canceled, match ($cancelSource) {
            CancelSource::Customer => [OrderStatus::PendingPayment, OrderStatus::Paid],
            CancelSource::Admin => [OrderStatus::PendingPayment, OrderStatus::Paid, OrderStatus::Shipped],
            CancelSource::PaymentTimeout => [OrderStatus::PendingPayment],
        });
        $this->saveStatus($salesOrder, OrderStatus::Canceled, 'canceled_at');
    }

    /**
     * @param  list<OrderStatus>  $allowedStatusItems
     */
    private function checkCurrentStatus(SalesOrder $salesOrder, OrderStatus $targetStatus, array $allowedStatusItems): void
    {
        if (! in_array($salesOrder->status, $allowedStatusItems, true)) {
            throw new InvalidOrderStateException($salesOrder->status, $targetStatus);
        }
    }

    private function saveStatus(SalesOrder $salesOrder, OrderStatus $targetStatus, string $timestampColumn): void
    {
        $salesOrder->forceFill(['status' => $targetStatus, $timestampColumn => now()])->save();
    }
}
