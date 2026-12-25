<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Models;

use App\Models\BaseModel;
use App\Models\Market;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\ProductCatalog\Models\ProductItem;

/**
 * A user's cart, stored in "carts". One per user and market, created when
 * the first product is added. So all its amounts are in one currency.
 *
 * @property string $id
 * @property string $user_id
 * @property string $market_id
 * @property-read Market $market
 * @property-read Collection<int, CartItem> $cartItems
 */
final class CustomerCart extends BaseModel
{
    public const int MAX_ITEM_COUNT = 50;

    protected $table = 'carts';

    protected $fillable = ['user_id', 'market_id'];

    /**
     * The user's cart in this market, with its items and their products. A user
     * without one gets an empty one that is not saved: reading never writes.
     */
    public static function findForUser(string $userId, Market $market): self
    {
        $customerCart = self::queryForUser($userId, $market)
            ->with(['cartItems.productItem' => fn (BelongsTo $productRelation) => $productRelation->with(ProductItem::loadListing($market))])
            ->first();
        $customerCart ??= (new self(['user_id' => $userId, 'market_id' => $market->id]))->setRelation('cartItems', new Collection);

        return $customerCart->setRelation('market', $market);
    }

    /**
     * @return Builder<self>
     */
    public static function queryForUser(string $userId, Market $market): Builder
    {
        return self::query()->where('user_id', $userId)->where('market_id', $market->id);
    }

    /**
     * @return BelongsTo<Market, $this>
     */
    public function market(): BelongsTo
    {
        return $this->belongsTo(Market::class, 'market_id');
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
     * What can be ordered, at today's prices. Unavailable items stay in the
     * cart, but nobody can pay for them.
     */
    public function getSubtotal(): int
    {
        return (int) $this->cartItems->filter(fn (CartItem $cartItem): bool => $cartItem->isAvailable())->sum(fn (CartItem $cartItem): int => $cartItem->getLineTotal());
    }
}
