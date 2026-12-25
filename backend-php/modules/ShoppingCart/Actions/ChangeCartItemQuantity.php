<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Actions;

use App\Models\Market;
use Modules\ShoppingCart\Models\CustomerCart;
use Modules\ShoppingCart\Services\CartLock;

/**
 * Sets the quantity of one item. An item of another user or market is not found.
 */
final class ChangeCartItemQuantity
{
    public function __construct(private readonly CartLock $cartLock) {}

    public function execute(string $userId, Market $market, string $cartItemId, int $newQuantity): void
    {
        $this->cartLock->run($userId, $market, function (CustomerCart $customerCart) use ($cartItemId, $newQuantity): void {
            $customerCart->cartItems()->findOrFail($cartItemId)->update(['quantity' => $newQuantity]);
        });
    }
}
