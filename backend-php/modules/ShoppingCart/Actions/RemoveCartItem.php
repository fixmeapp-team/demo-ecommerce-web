<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Actions;

use Modules\ShoppingCart\Models\CustomerCart;
use Modules\ShoppingCart\Services\CartLock;

/**
 * Removes one item. An item of another user's cart is not found.
 */
final class RemoveCartItem
{
    public function __construct(private readonly CartLock $cartLock) {}

    public function execute(string $userId, string $cartItemId): void
    {
        $this->cartLock->run($userId, function (CustomerCart $customerCart) use ($cartItemId): void {
            $customerCart->cartItems()->findOrFail($cartItemId)->delete();
        });
    }
}
