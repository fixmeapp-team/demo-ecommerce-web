<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Database\Factories;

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
            'name' => ['vi' => "Sản phẩm {$productNumber}", 'en' => "Product {$productNumber}"],
            'description' => null,
            'price' => 100_000,
            'stock_quantity' => 10,
            'image_url' => null,
            'is_active' => true,
        ];
    }

    public function asInactive(): self
    {
        return $this->state(['is_active' => false]);
    }

    public function asOutOfStock(): self
    {
        return $this->state(['stock_quantity' => 0]);
    }
}
