<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Actions;

use Illuminate\Support\Facades\DB;
use Modules\OrderProcessing\Exceptions\InvalidOrderStateException;
use Modules\OrderProcessing\Models\SalesOrder;
use Modules\OrderProcessing\Services\OrderStatusTransition;

/**
 * Marks a paid order as shipped. The order's row is locked, so it cannot be
 * canceled at the same moment.
 */
final class ShipOrder
{
    public function __construct(private readonly OrderStatusTransition $statusTransition) {}

    /**
     * @throws InvalidOrderStateException
     */
    public function execute(string $orderId): SalesOrder
    {
        return DB::transaction(function () use ($orderId): SalesOrder {
            $salesOrder = SalesOrder::query()->lockForUpdate()->findOrFail($orderId);
            $this->statusTransition->markShipped($salesOrder);

            return $salesOrder;
        });
    }
}
