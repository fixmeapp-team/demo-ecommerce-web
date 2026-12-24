<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Models;

use App\Enums\CurrencyCode;
use App\Models\BaseModel;
use App\Models\RecordedModel;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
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
     * The products shoppers may see: active and not deleted.
     *
     * @return Builder<self>
     */
    public static function queryVisible(): Builder
    {
        return self::query()->where('is_active', true);
    }

    /**
     * @return BelongsTo<ProductCategory, $this>
     */
    public function productCategory(): BelongsTo
    {
        return $this->belongsTo(ProductCategory::class, 'category_id');
    }

    /**
     * Whether shoppers may order it at all, whatever the stock.
     */
    public function isPurchasable(): bool
    {
        return $this->is_active && ! $this->trashed();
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
