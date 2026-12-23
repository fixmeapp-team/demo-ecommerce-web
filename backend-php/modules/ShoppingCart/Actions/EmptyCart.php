<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Actions;

use Modules\ShoppingCart\Models\CustomerCart;
use Modules\ShoppingCart\Services\CartLock;

/**
 * Removes every item. Nothing to remove is fine too.
 */
final class EmptyCart
{
    public function __construct(private readonly CartLock $cartLock) {}

    public function execute(string $userId): void
    {
        $this->cartLock->run($userId, function (CustomerCart $customerCart): void {
            $customerCart->cartItems()->delete();
        });
    }
}
