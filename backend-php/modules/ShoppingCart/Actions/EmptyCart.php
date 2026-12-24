<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Actions;

use App\Models\Market;
use Modules\ShoppingCart\Models\CustomerCart;
use Modules\ShoppingCart\Services\CartLock;

/**
 * Removes every item. Nothing to remove is fine too.
 */
final class EmptyCart
{
    public function __construct(private readonly CartLock $cartLock) {}

    public function execute(string $userId, Market $market): void
    {
        $this->cartLock->run($userId, $market, function (CustomerCart $customerCart): void {
            $customerCart->cartItems()->delete();
        });
    }
}
