<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Database\Seeders;

use App\Models\Market;
use App\Services\DemoFixture;
use Illuminate\Database\Seeder;
use Illuminate\Support\Arr;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ProductCatalog\Models\ProductListing;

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
            $demoFixture->saveModel(ProductItem::class, [...Arr::except($productRow, 'listings'), 'deleted_at' => null]);
            $this->saveListings($productRow['id'], $productRow['listings'], $productRow['created_minutes_ago'], $demoFixture);
        }
    }

    /**
     * @param  list<array<string, mixed>>  $listingRows
     */
    private function saveListings(string $productId, array $listingRows, int $createdMinutesAgo, DemoFixture $demoFixture): void
    {
        $marketIdMap = Market::query()->pluck('id', 'code');

        // One that an admin or an older version of the shop has added keeps its id.
        $listingIdMap = ProductListing::withTrashed()->where('product_id', $productId)->pluck('id', 'market_id');

        foreach ($listingRows as $listingRow) {
            $marketId = $marketIdMap[$listingRow['market_code']];
            $demoFixture->saveModel(ProductListing::class, [
                ...Arr::except($listingRow, ['market_code', 'currency']),
                'id' => $listingIdMap[$marketId] ?? $listingRow['id'],
                'product_id' => $productId,
                'market_id' => $marketId,
                'created_minutes_ago' => $createdMinutesAgo,
                'deleted_at' => null,
            ]);
        }

        ProductListing::query()->where('product_id', $productId)
            ->whereNotIn('market_id', $marketIdMap->only(array_column($listingRows, 'market_code')))->delete();
    }
}
