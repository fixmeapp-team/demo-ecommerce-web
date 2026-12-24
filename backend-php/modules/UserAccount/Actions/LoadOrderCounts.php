<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\OrderCounter;

/**
 * Sets the number of orders of these users, with one query for all of them.
 */
final class LoadOrderCounts
{
    public function __construct(private readonly OrderCounter $orderCounter) {}

    /**
     * @param  iterable<UserAccount>  $userAccountItems
     */
    public function execute(iterable $userAccountItems): void
    {
        $userIdItems = [];

        foreach ($userAccountItems as $userAccount) {
            $userIdItems[] = $userAccount->id;
        }

        $orderCountMap = $this->orderCounter->countOrders($userIdItems);

        foreach ($userAccountItems as $userAccount) {
            $userAccount->orderCount = $orderCountMap[$userAccount->id] ?? 0;
        }
    }
}
