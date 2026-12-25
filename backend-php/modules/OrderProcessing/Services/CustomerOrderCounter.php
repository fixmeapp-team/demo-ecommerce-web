<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Services;

use Modules\OrderProcessing\Models\SalesOrder;
use Modules\UserAccount\Services\OrderCounter;

/**
 * Counts every order of a user, canceled ones too.
 */
final class CustomerOrderCounter implements OrderCounter
{
    public function countOrders(array $userIdItems): array
    {
        return SalesOrder::query()
            ->whereIn('user_id', $userIdItems)
            ->groupBy('user_id')
            ->selectRaw('user_id, count(*) as order_count')
            ->pluck('order_count', 'user_id')
            ->map(fn (mixed $orderCount): int => (int) $orderCount)
            ->all();
    }
}
