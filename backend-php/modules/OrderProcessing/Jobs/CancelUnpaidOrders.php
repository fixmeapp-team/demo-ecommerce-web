<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Jobs;

use App\Jobs\BaseJob;
use Modules\OrderProcessing\Actions\CancelOrder;
use Modules\OrderProcessing\Enums\CancelSource;
use Modules\OrderProcessing\Enums\OrderStatus;
use Modules\OrderProcessing\Exceptions\InvalidOrderStateException;
use Modules\OrderProcessing\Models\SalesOrder;
use Throwable;

/**
 * Cancels the orders that were not paid in time (config/orders.php), so their
 * stock can be sold again. Scheduled every minute. Running it in two backends
 * at once is safe: CancelOrder locks each order and checks its status again.
 */
final class CancelUnpaidOrders extends BaseJob
{
    public function handle(CancelOrder $cancelOrder): void
    {
        $overdueOrderItems = SalesOrder::query()
            ->select('id')
            ->where('status', OrderStatus::PendingPayment)
            ->where('created_at', '<=', now()->subMinutes((int) config('orders.unpaid_timeout_minutes')))
            ->lazyById(100);

        foreach ($overdueOrderItems as $overdueOrder) {
            try {
                $cancelOrder->execute($overdueOrder->id, CancelSource::PaymentTimeout);
            } catch (InvalidOrderStateException) {
                // Paid or canceled since the query: leave it.
            } catch (Throwable $thrownError) {
                // One broken order must not keep the others from being canceled.
                report($thrownError);
            }
        }
    }
}
