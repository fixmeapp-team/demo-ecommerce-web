<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Actions;

use App\Exceptions\InvalidFieldException;
use App\Models\Market;
use App\Services\FieldError;
use Illuminate\Database\Eloquent\Collection;
use Modules\OrderProcessing\Enums\OrderStatus;
use Modules\OrderProcessing\Models\SalesOrder;
use Modules\OrderProcessing\Services\OrderCodeGenerator;
use Modules\ProductCatalog\Actions\ReserveItemStock;
use Modules\ProductCatalog\Exceptions\ItemShortageException;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ProductCatalog\Models\ProductListing;
use Modules\ShoppingCart\Actions\CheckOutCart;
use Modules\ShoppingCart\Models\CartItem;

/**
 * Turns the whole cart into an order, in one transaction: takes the stock,
 * copies each product's SKU, name and price, and empties the cart. If anything
 * is wrong, nothing changes.
 */
final class PlaceOrder
{
    /** Free shipping in v1. */
    public const int SHIPPING_FEE = 0;

    public function __construct(
        private readonly CheckOutCart $checkOutCart,
        private readonly ReserveItemStock $reserveItemStock,
        private readonly OrderCodeGenerator $orderCodeGenerator,
    ) {}

    /**
     * @param  array<string, string|null>  $shippingAddress
     *
     * @throws InvalidFieldException when the cart is empty or an item cannot be ordered.
     */
    public function execute(string $userId, Market $market, array $shippingAddress, ?string $deliveryNote): SalesOrder
    {
        return $this->checkOutCart->execute(
            $userId,
            $market,
            fn (Collection $cartItems): SalesOrder => $this->createOrder($userId, $market, $cartItems, $shippingAddress, $deliveryNote),
        );
    }

    /**
     * @param  Collection<int, CartItem>  $cartItems
     * @param  array<string, string|null>  $shippingAddress
     */
    private function createOrder(string $userId, Market $market, Collection $cartItems, array $shippingAddress, ?string $deliveryNote): SalesOrder
    {
        $productItems = $this->reserveCartStock($market, $cartItems);
        $lineAttributeItems = [];

        foreach ($cartItems as $cartItem) {
            /** @var ProductItem $productItem */
            $productItem = $productItems->find($cartItem->product_id);
            /** @var ProductListing $productListing */
            $productListing = $productItem->marketListing;
            $lineAttributeItems[] = [
                'product_id' => $productItem->id,
                'sku' => $productItem->sku,
                'name' => $productListing->name,
                'unit_price' => $productListing->price,
                'quantity' => $cartItem->quantity,
                'line_total' => $productListing->price * $cartItem->quantity,
            ];
        }

        $orderSubtotal = array_sum(array_column($lineAttributeItems, 'line_total'));
        $salesOrder = SalesOrder::query()->create([
            'code' => $this->orderCodeGenerator->generate(now()),
            'user_id' => $userId,
            'market_id' => $market->id,
            'status' => OrderStatus::PendingPayment,
            'currency' => $market->currency,
            'subtotal' => $orderSubtotal,
            'shipping_fee' => self::SHIPPING_FEE,
            'total' => $orderSubtotal + self::SHIPPING_FEE,
            'shipping_address' => $shippingAddress,
            'note' => $deliveryNote,
        ]);
        $salesOrder->lineItems()->createMany($lineAttributeItems);

        return $salesOrder;
    }

    /**
     * @param  Collection<int, CartItem>  $cartItems
     * @return Collection<int, ProductItem>
     */
    private function reserveCartStock(Market $market, Collection $cartItems): Collection
    {
        try {
            return $this->reserveItemStock->execute($market, $cartItems->pluck('quantity', 'product_id')->all());
        } catch (ItemShortageException $shortageException) {
            throw $this->makeCartException($cartItems, $shortageException->remainingStockMap);
        }
    }

    /**
     * The same problem in the client's terms: one error per cart item.
     *
     * @param  Collection<int, CartItem>  $cartItems
     * @param  array<string, int|null>  $remainingStockMap
     */
    private function makeCartException(Collection $cartItems, array $remainingStockMap): InvalidFieldException
    {
        $fieldErrorItems = [];

        foreach ($cartItems as $cartItem) {
            if (! array_key_exists($cartItem->product_id, $remainingStockMap)) {
                continue;
            }

            $remainingStock = $remainingStockMap[$cartItem->product_id];
            $fieldErrorItems[] = new FieldError(
                "cart.items.{$cartItem->id}",
                $remainingStock === null ? 'not_available' : 'out_of_stock',
                match ($remainingStock) {
                    null => (string) __('problem.field_errors.not_available'),
                    0 => (string) __('problem.field_errors.out_of_stock'),
                    default => (string) __('problem.field_errors.low_stock', ['count' => $remainingStock]),
                },
            );
        }

        return (new InvalidFieldException(...$fieldErrorItems))->setProblemTitle((string) __('problem.titles.out_of_stock'));
    }
}
