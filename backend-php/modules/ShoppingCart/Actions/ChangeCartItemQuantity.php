<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Actions;

use Modules\ShoppingCart\Models\CustomerCart;
use Modules\ShoppingCart\Services\CartLock;

/**
 * Sets the quantity of one item. An item of another user's cart is not found.
 */
final class ChangeCartItemQuantity
{
    public function __construct(private readonly CartLock $cartLock) {}

    public function execute(string $userId, string $cartItemId, int $newQuantity): void
    {
        $this->cartLock->run($userId, function (CustomerCart $customerCart) use ($cartItemId, $newQuantity): void {
            $customerCart->cartItems()->findOrFail($cartItemId)->update(['quantity' => $newQuantity]);
        });
    }
}
