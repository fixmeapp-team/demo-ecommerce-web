<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Database\Factories;

use App\Models\Market;
use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;

/**
 * @extends Factory<ProductItem>
 */
final class ProductItemFactory extends Factory
{
    protected $model = ProductItem::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $productNumber = fake()->unique()->numberBetween(1, 1_000_000);

        return [
            'category_id' => ProductCategory::factory(),
            'sku' => "SKU-{$productNumber}",
            'stock_quantity' => 10,
            'image_url' => null,
        ];
    }

    /**
     * Every product is on sale in Vietnam. ProductListingFactory adds other markets.
     */
    public function configure(): self
    {
        return $this->withListing([
            'name' => fn (): string => 'Sản phẩm '.fake()->unique()->numberBetween(1, 1_000_000),
            'price' => 100_000,
        ]);
    }

    /**
     * Changes the listing in Vietnam.
     *
     * @param  array<string, mixed>  $listingState
     */
    public function withListing(array $listingState): self
    {
        return $this->afterCreating(function (ProductItem $productItem) use ($listingState): void {
            $productItem->productListings()->updateOrCreate(
                ['market_id' => Market::query()->where('code', 'vn')->sole()->id],
                array_map(value(...), $listingState),
            );
        });
    }

    public function asInactive(): self
    {
        return $this->withListing(['is_active' => false]);
    }

    public function asOutOfStock(): self
    {
        return $this->state(['stock_quantity' => 0]);
    }
}
