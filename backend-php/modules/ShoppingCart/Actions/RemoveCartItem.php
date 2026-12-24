<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Actions;

use App\Models\Market;
use Modules\ShoppingCart\Models\CustomerCart;
use Modules\ShoppingCart\Services\CartLock;

/**
 * Removes one item. An item of another user or market is not found.
 */
final class RemoveCartItem
{
    public function __construct(private readonly CartLock $cartLock) {}

    public function execute(string $userId, Market $market, string $cartItemId): void
    {
        $this->cartLock->run($userId, $market, function (CustomerCart $customerCart) use ($cartItemId): void {
            $customerCart->cartItems()->findOrFail($cartItemId)->delete();
        });
    }
}
