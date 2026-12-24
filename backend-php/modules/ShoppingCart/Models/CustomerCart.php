<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Models;

use App\Models\BaseModel;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A user's cart, stored in "carts". One per user, created when the first
 * product is added.
 *
 * @property string $id
 * @property string $user_id
 * @property-read Collection<int, CartItem> $cartItems
 */
final class CustomerCart extends BaseModel
{
    public const int MAX_ITEM_COUNT = 50;

    protected $table = 'carts';

    protected $fillable = ['user_id'];

    /**
     * The user's cart with its items and their products. A user without a cart
     * gets an empty one that is not saved: reading never writes.
     */
    public static function findForUser(string $userId): self
    {
        $customerCart = self::query()->with('cartItems.productItem')->where('user_id', $userId)->first();

        return $customerCart ?? (new self(['user_id' => $userId]))->setRelation('cartItems', new Collection);
    }

    /**
     * In the order they were added.
     *
     * @return HasMany<CartItem, $this>
     */
    public function cartItems(): HasMany
    {
        return $this->hasMany(CartItem::class, 'cart_id')->orderBy('created_at')->orderBy('id');
    }

    /**
     * Sum of every line at today's prices, unavailable items included, so the
     * subtotal always equals the lines shown.
     */
    public function getSubtotal(): int
    {
        return (int) $this->cartItems->sum(fn (CartItem $cartItem): int => $cartItem->getLineTotal());
    }
}
