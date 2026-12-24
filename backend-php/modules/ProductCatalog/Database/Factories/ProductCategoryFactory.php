<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\ProductCatalog\Models\ProductCategory;

/**
 * @extends Factory<ProductCategory>
 */
final class ProductCategoryFactory extends Factory
{
    protected $model = ProductCategory::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $categoryNumber = fake()->unique()->numberBetween(1, 1_000_000);

        return [
            'slug' => "category-{$categoryNumber}",
            'name' => ['vi' => "Danh mục {$categoryNumber}", 'en' => "Category {$categoryNumber}"],
            'parent_id' => null,
            'position' => 0,
        ];
    }
}
