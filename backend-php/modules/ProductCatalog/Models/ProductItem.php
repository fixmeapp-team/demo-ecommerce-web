<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Models;

use App\Models\BaseModel;
use App\Models\Market;
use App\Models\RecordedModel;
use Closure;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\SoftDeletingScope;
use Illuminate\Support\Carbon;
use Modules\ProductCatalog\Database\Factories\ProductItemFactory;

/**
 * What is the same everywhere about a product, stored in "products". Its name and price in a
 * market are a ProductListing. Deleting one keeps the row, because orders and carts point to it.
 *
 * @property string $id
 * @property string|null $category_id Null only on a deleted product whose category was deleted later.
 * @property string $sku
 * @property int $stock_quantity
 * @property string|null $image_url
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 * @property-read ProductListing|null $marketListing
 * @property-read Collection<int, ProductListing> $productListings
 */
#[UseFactory(ProductItemFactory::class)]
final class ProductItem extends BaseModel implements RecordedModel
{
    /** @use HasFactory<ProductItemFactory> */
    use HasFactory;

    use SoftDeletes;

    /** The largest value of a MySQL integer column. */
    public const int MAX_STOCK_QUANTITY = 2_147_483_647;

    protected $table = 'products';

    protected $fillable = ['category_id', 'sku', 'stock_quantity', 'image_url'];

    protected $attributes = ['stock_quantity' => 0];

    /**
     * The products shoppers may see in this market, with their listing there.
     *
     * @return Builder<self>
     */
    public static function queryOffered(Market $market): Builder
    {
        return self::query()
            ->whereHas('marketListing', fn (Builder $listingBuilder) => $listingBuilder->where('market_id', $market->id)->where('is_active', true))
            ->with(self::loadListing($market));
    }

    /**
     * For with(): fills "marketListing" with the listing in this market, also one that has ended.
     *
     * @return array<string, Closure(HasOne<ProductListing, self>): mixed>
     */
    public static function loadListing(Market $market): array
    {
        return ['marketListing' => fn (HasOne $listingRelation) => $listingRelation->withoutGlobalScope(SoftDeletingScope::class)->where('market_id', $market->id)];
    }

    /**
     * Load it with loadListing(): a product has one for each market.
     *
     * @return HasOne<ProductListing, $this>
     */
    public function marketListing(): HasOne
    {
        return $this->hasOne(ProductListing::class, 'product_id');
    }

    /**
     * Where the product is sold, hidden listings too.
     *
     * @return HasMany<ProductListing, $this>
     */
    public function productListings(): HasMany
    {
        return $this->hasMany(ProductListing::class, 'product_id');
    }

    /**
     * @return BelongsTo<ProductCategory, $this>
     */
    public function productCategory(): BelongsTo
    {
        return $this->belongsTo(ProductCategory::class, 'category_id');
    }

    /**
     * Whether shoppers may order it at all in the market of the loaded listing, whatever the stock.
     */
    public function isPurchasable(): bool
    {
        return ! $this->trashed() && $this->marketListing !== null
            && $this->marketListing->is_active && ! $this->marketListing->trashed();
    }

    public function getRecordedType(): string
    {
        return 'product';
    }

    public function getRecordedLabel(): string
    {
        return $this->sku;
    }

    /**
     * The fields of a listing have the market in their name: "price.intl".
     */
    public function getRecordedValues(): array
    {
        $valueMap = $this->only(['category_id', 'sku', 'stock_quantity', 'image_url']);

        // Read again: the loaded listings may be from before the change.
        foreach ($this->productListings()->with('market')->get() as $productListing) {
            foreach (['name', 'description', 'price', 'is_active'] as $fieldName) {
                $valueMap["{$fieldName}.{$productListing->market->code}"] = $productListing->getAttribute($fieldName);
            }
        }

        return $valueMap;
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['stock_quantity' => 'integer'];
    }
}
