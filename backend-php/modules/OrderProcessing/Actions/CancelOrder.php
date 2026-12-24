<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Actions;

use Illuminate\Support\Facades\DB;
use Modules\OrderProcessing\Enums\CancelSource;
use Modules\OrderProcessing\Exceptions\InvalidOrderStateException;
use Modules\OrderProcessing\Models\SalesOrder;
use Modules\OrderProcessing\Services\OrderStatusTransition;
use Modules\ProductCatalog\Actions\RestoreItemStock;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Cancels an order and puts its stock back. The order's row is locked, so the
 * stock never goes back twice.
 */
final class CancelOrder
{
    public function __construct(
        private readonly OrderStatusTransition $statusTransition,
        private readonly RestoreItemStock $restoreItemStock,
        private readonly AdminChangeLog $changeLog,
    ) {}

    /**
     * @throws InvalidOrderStateException
     */
    public function execute(string $orderId, CancelSource $cancelSource): SalesOrder
    {
        return DB::transaction(function () use ($orderId, $cancelSource): SalesOrder {
            $salesOrder = SalesOrder::query()->lockForUpdate()->findOrFail($orderId);

            $oldValueMap = $this->changeLog->readValues($salesOrder);
            $this->statusTransition->markCanceled($salesOrder, $cancelSource);
            $this->restoreItemStock->execute($salesOrder->getQuantityMap());

            if ($cancelSource === CancelSource::Admin) {
                $this->changeLog->recordStep('canceled', $salesOrder, $oldValueMap);
            }

            return $salesOrder;
        });
    }
}
