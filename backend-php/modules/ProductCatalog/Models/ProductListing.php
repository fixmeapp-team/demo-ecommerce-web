<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Models;

use App\Models\BaseModel;
use App\Models\Market;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;
use Modules\ProductCatalog\Database\Factories\ProductListingFactory;

/**
 * What a product is called and costs in one market, stored in "product_listings".
 * Without a listing, the product is not sold there. A deleted one keeps its row:
 * carts still show the name of what is no longer sold.
 *
 * @property string $id
 * @property string $product_id
 * @property string $market_id
 * @property string $name
 * @property string|null $description
 * @property int $price In the smallest unit of the market's currency.
 * @property bool $is_active
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 * @property-read Market $market
 */
#[UseFactory(ProductListingFactory::class)]
final class ProductListing extends BaseModel
{
    /** @use HasFactory<ProductListingFactory> */
    use HasFactory;

    use SoftDeletes;

    /**
     * One trillion đồng, or ten billion dollars. A full cart (50 products, 99 of each) then
     * stays below the largest integer that JavaScript clients read exactly.
     */
    public const int MAX_PRICE = 1_000_000_000_000;

    public const int MAX_TEXT_LENGTH = 2000;

    protected $table = 'product_listings';

    protected $fillable = ['product_id', 'market_id', 'name', 'description', 'price', 'is_active'];

    protected $attributes = ['is_active' => true];

    /**
     * @return BelongsTo<Market, $this>
     */
    public function market(): BelongsTo
    {
        return $this->belongsTo(Market::class);
    }

    /**
     * @return BelongsTo<ProductItem, $this>
     */
    public function productItem(): BelongsTo
    {
        return $this->belongsTo(ProductItem::class, 'product_id');
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['price' => 'integer', 'is_active' => 'boolean'];
    }
}
