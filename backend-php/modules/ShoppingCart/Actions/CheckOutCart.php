<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Actions;

use App\Exceptions\InvalidFieldException;
use App\Models\Market;
use App\Services\FieldError;
use Closure;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Modules\ShoppingCart\Models\CartItem;
use Modules\ShoppingCart\Models\CustomerCart;

/**
 * Hands the cart's items to an order and empties the cart, in one transaction:
 * if the order fails, the cart stays as it was.
 */
final class CheckOutCart
{
    /**
     * @template TOrder
     *
     * @param  Closure(Collection<int, CartItem>): TOrder  $orderCallback
     * @return TOrder
     *
     * @throws InvalidFieldException when the cart is empty.
     */
    public function execute(string $userId, Market $market, Closure $orderCallback): mixed
    {
        return DB::transaction(function () use ($userId, $market, $orderCallback): mixed {
            // Both reads lock. A plain read could still see the items that another
            // checkout of the same cart has just turned into an order.
            $customerCart = CustomerCart::queryForUser($userId, $market)->lockForUpdate()->first();
            $cartItems = $customerCart?->cartItems()->lockForUpdate()->get();

            if ($cartItems === null || $cartItems->isEmpty()) {
                throw new InvalidFieldException(new FieldError('cart', 'empty', (string) __('problem.field_errors.empty_cart')));
            }

            $placedOrder = $orderCallback($cartItems);
            CartItem::query()->whereKey($cartItems->modelKeys())->delete();

            return $placedOrder;
        });
    }
}
