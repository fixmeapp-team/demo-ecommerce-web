<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Actions;

use App\Exceptions\InvalidFieldException;
use App\Models\Market;
use App\Services\FieldError;
use App\Services\UniqueFieldGuard;
use Illuminate\Support\Facades\DB;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Creates or updates a product. An update works on the row as it is now, not
 * as it was when the request was validated, so it neither undoes nor misses
 * what a sale or another admin changed in between. Listings are saved with a
 * new product only: later, SaveProductListing changes them one by one.
 */
final class SaveProductItem
{
    public function __construct(private readonly AdminChangeLog $changeLog) {}

    /**
     * @param  array<string, mixed>  $attributeMap  Validated fields; those left out do not change.
     * @param  list<array<string, mixed>>  $listingRowItems  The listings of a new product, each with its "market_code".
     */
    public function execute(ProductItem $productItem, array $attributeMap, array $listingRowItems = []): ProductItem
    {
        return UniqueFieldGuard::run(['sku'], fn (): ProductItem => DB::transaction(function () use ($productItem, $attributeMap, $listingRowItems): ProductItem {
            // The category first, then the product: DeleteProductCategory locks in the same order.
            if (isset($attributeMap['category_id'])) {
                $attributeMap['category_id'] = $this->lockCategory($attributeMap['category_id'])->id;
            }

            if ($productItem->exists) {
                $productItem = ProductItem::query()->lockForUpdate()->findOrFail($productItem->id);
            }

            $oldValueMap = $productItem->exists ? $this->changeLog->readValues($productItem) : null;

            $productItem->fill($attributeMap)->save();
            $this->createListings($productItem, $listingRowItems);
            $this->changeLog->recordSave($productItem, $oldValueMap);

            return $productItem;
        }));
    }

    /**
     * @param  list<array<string, mixed>>  $listingRowItems
     */
    private function createListings(ProductItem $productItem, array $listingRowItems): void
    {
        $marketMap = $listingRowItems === [] ? [] : Market::query()->get()->keyBy('code');

        foreach ($listingRowItems as $listingRow) {
            $productItem->productListings()->create([...$listingRow, 'market_id' => $marketMap[$listingRow['market_code']]->id]);
        }
    }

    /**
     * The category may have been deleted since the request was validated.
     */
    private function lockCategory(string $categoryId): ProductCategory
    {
        return ProductCategory::query()->sharedLock()->find($categoryId)
            ?? throw new InvalidFieldException(new FieldError('category_id', 'not_found', (string) __('validation.exists', ['attribute' => 'category_id'])));
    }
}
