<?php

declare(strict_types=1);

namespace Modules\UserAccount\Services;

/**
 * How many orders users have placed. OrderProcessing implements it, as this
 * module cannot know orders.
 */
interface OrderCounter
{
    /**
     * @param  list<string>  $userIdItems
     * @return array<string, int> By user id. Users without orders may be missing.
     */
    public function countOrders(array $userIdItems): array;
}
