<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Actions;

use Illuminate\Support\Facades\DB;
use Modules\OrderProcessing\Enums\PaymentOutcome;
use Modules\OrderProcessing\Exceptions\InvalidOrderStateException;
use Modules\OrderProcessing\Exceptions\PaymentFailedException;
use Modules\OrderProcessing\Models\SalesOrder;
use Modules\OrderProcessing\Services\FakePaymentGateway;
use Modules\OrderProcessing\Services\OrderStatusTransition;

/**
 * Pays an order. The order's row is locked, so it is never charged twice or
 * canceled while the payment runs.
 */
final class PayOrder
{
    public function __construct(
        private readonly OrderStatusTransition $statusTransition,
        private readonly FakePaymentGateway $paymentGateway,
    ) {}

    /**
     * @throws InvalidOrderStateException
     * @throws PaymentFailedException
     */
    public function execute(string $orderId, PaymentOutcome $paymentOutcome): SalesOrder
    {
        return DB::transaction(function () use ($orderId, $paymentOutcome): SalesOrder {
            $salesOrder = SalesOrder::query()->lockForUpdate()->findOrFail($orderId);

            $this->statusTransition->checkPayment($salesOrder);
            $this->paymentGateway->charge($salesOrder->total, $paymentOutcome);
            $this->statusTransition->markPaid($salesOrder);

            return $salesOrder;
        });
    }
}
