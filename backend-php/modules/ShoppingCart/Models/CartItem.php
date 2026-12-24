<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Models;

use App\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Modules\ProductCatalog\Models\ProductItem;

/**
 * One product in a cart. Price and availability always come from the product
 * as it is now; nothing is reserved until the order is placed.
 *
 * @property string $id
 * @property string $cart_id
 * @property string $product_id
 * @property int $quantity
 * @property Carbon|null $created_at
 * @property-read ProductItem $productItem
 */
final class CartItem extends BaseModel
{
    public const int MIN_QUANTITY = 1;

    public const int MAX_QUANTITY = 99;

    protected $table = 'cart_items';

    protected $fillable = ['cart_id', 'product_id', 'quantity'];

    /**
     * Deleted products too: their items stay in the cart, flagged.
     *
     * @return BelongsTo<ProductItem, $this>
     */
    public function productItem(): BelongsTo
    {
        return $this->belongsTo(ProductItem::class, 'product_id')->withTrashed();
    }

    public function getLineTotal(): int
    {
        return $this->productItem->price * $this->quantity;
    }

    /**
     * How many could be ordered now. Less than the quantity means that the
     * order would be refused.
     */
    public function getAvailableQuantity(): int
    {
        return $this->productItem->isPurchasable()
            ? min($this->quantity, $this->productItem->stock_quantity)
            : 0;
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['quantity' => 'integer'];
    }
}
