<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Models;

use App\Enums\CurrencyCode;
use App\Models\BaseModel;
use App\Models\Market;
use App\Models\RecordedModel;
use Closure;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\SoftDeletingScope;
use Illuminate\Support\Carbon;
use Modules\ProductCatalog\Database\Factories\ProductItemFactory;

/**
 * A product, stored in "products". Deleting one keeps the row, because orders
 * and carts point to it.
 *
 * @property string $id
 * @property string|null $category_id Null only on a deleted product whose category was deleted later.
 * @property string $sku
 * @property array<string, string> $name Text by language code.
 * @property array<string, string>|null $description Text by language code.
 * @property int $price Whole đồng.
 * @property CurrencyCode $currency
 * @property int $stock_quantity
 * @property string|null $image_url
 * @property bool $is_active
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 * @property-read ProductListing|null $marketListing
 */
#[UseFactory(ProductItemFactory::class)]
final class ProductItem extends BaseModel implements RecordedModel
{
    /** @use HasFactory<ProductItemFactory> */
    use HasFactory;

    use SoftDeletes;

    /**
     * One trillion đồng. A full cart (50 products, 99 of each) then stays below
     * the largest integer that JavaScript clients read exactly.
     */
    public const int MAX_PRICE = 1_000_000_000_000;

    /** The largest value of a MySQL integer column. */
    public const int MAX_STOCK_QUANTITY = 2_147_483_647;

    protected $table = 'products';

    protected $fillable = [
        'category_id', 'sku', 'name', 'description', 'price', 'currency', 'stock_quantity', 'image_url', 'is_active',
    ];

    protected $attributes = [
        'currency' => 'VND',
        'stock_quantity' => 0,
        'is_active' => true,
    ];

    /**
     * Until admins can edit listings (#81), what they enter for a product is its listing in Vietnam.
     */
    protected static function booted(): void
    {
        self::saved(function (self $productItem): void {
            ProductListing::query()->updateOrCreate(
                ['product_id' => $productItem->id, 'market_id' => Market::query()->where('code', 'vn')->sole()->id],
                [
                    'name' => $productItem->name['vi'] ?? array_first($productItem->name),
                    'description' => $productItem->description['vi'] ?? array_first($productItem->description ?? []),
                    'price' => $productItem->price,
                    'is_active' => $productItem->is_active,
                ],
            );
        });
    }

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

    public function getRecordedValues(): array
    {
        return $this->only([
            'category_id', 'sku', 'name', 'description', 'price', 'currency', 'stock_quantity', 'image_url', 'is_active',
        ]);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'name' => 'array',
            'description' => 'array',
            'price' => 'integer',
            'currency' => CurrencyCode::class,
            'stock_quantity' => 'integer',
            'is_active' => 'boolean',
        ];
    }
}
