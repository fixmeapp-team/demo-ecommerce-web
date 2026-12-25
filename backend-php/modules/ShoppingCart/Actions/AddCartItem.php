<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Actions;

use App\Exceptions\InvalidFieldException;
use App\Models\Market;
use App\Services\FieldError;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ShoppingCart\Models\CartItem;
use Modules\ShoppingCart\Models\CustomerCart;
use Modules\ShoppingCart\Services\CartLock;

/**
 * Adds a product, or more of a product that is already in the cart. Asking for
 * more than is in stock is allowed: the cart shows it, and checkout refuses it.
 */
final class AddCartItem
{
    public function __construct(private readonly CartLock $cartLock) {}

    /**
     * @throws InvalidFieldException
     */
    public function execute(string $userId, Market $market, string $productId, int $addedQuantity): void
    {
        $productItem = ProductItem::queryOffered($market)->find($productId);

        if ($productItem === null) {
            throw new InvalidFieldException(new FieldError('product_id', 'not_found', (string) __('validation.exists', ['attribute' => 'product_id'])));
        }

        if ($productItem->stock_quantity === 0) {
            throw new InvalidFieldException(new FieldError('product_id', 'out_of_stock', (string) __('problem.field_errors.out_of_stock')));
        }

        $this->cartLock->run($userId, $market, function (CustomerCart $customerCart) use ($productItem, $addedQuantity): void {
            $cartItem = $customerCart->cartItems()->where('product_id', $productItem->id)->first();

            if ($cartItem === null) {
                $this->checkItemLimit($customerCart);
                $customerCart->cartItems()->create(['product_id' => $productItem->id, 'quantity' => $addedQuantity]);

                return;
            }

            $newQuantity = $cartItem->quantity + $addedQuantity;

            if ($newQuantity > CartItem::MAX_QUANTITY) {
                throw new InvalidFieldException(new FieldError('quantity', 'out_of_range', (string) __('validation.between.numeric', [
                    'attribute' => 'quantity',
                    'min' => CartItem::MIN_QUANTITY,
                    'max' => CartItem::MAX_QUANTITY,
                ])));
            }

            $cartItem->update(['quantity' => $newQuantity]);
        });
    }

    private function checkItemLimit(CustomerCart $customerCart): void
    {
        if ($customerCart->cartItems()->count() >= CustomerCart::MAX_ITEM_COUNT) {
            throw new InvalidFieldException(new FieldError('items', 'too_many_items', (string) __('problem.field_errors.too_many_items', [
                'max' => CustomerCart::MAX_ITEM_COUNT,
            ])));
        }
    }
}
