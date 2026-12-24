<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Database\Seeders;

use App\Services\DemoFixture;
use Illuminate\Database\Seeder;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;

/**
 * The demo categories and products. Parents come before their children in the
 * fixture.
 */
final class ProductCatalogSeeder extends Seeder
{
    public function run(DemoFixture $demoFixture): void
    {
        foreach ($demoFixture->getRows('categories') as $categoryRow) {
            $demoFixture->saveModel(ProductCategory::class, $categoryRow);
        }

        foreach ($demoFixture->getRows('products') as $productRow) {
            $demoFixture->saveModel(ProductItem::class, [...$productRow, 'deleted_at' => null]);
        }
    }
}
