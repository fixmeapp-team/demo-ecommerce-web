<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Database\Factories;

use App\Models\Market;
use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ProductCatalog\Models\ProductListing;

/**
 * A listing in the market "intl": a product of ProductItemFactory has the one in "vn".
 *
 * @extends Factory<ProductListing>
 */
final class ProductListingFactory extends Factory
{
    protected $model = ProductListing::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'product_id' => ProductItem::factory(),
            'market_id' => fn (): string => Market::query()->where('code', 'intl')->sole()->id,
            'name' => 'Product '.fake()->unique()->numberBetween(1, 1_000_000),
            'description' => null,
            'price' => 1999,
            'is_active' => true,
        ];
    }

    public function asInactive(): self
    {
        return $this->state(['is_active' => false]);
    }
}
