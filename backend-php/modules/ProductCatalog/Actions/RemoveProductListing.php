<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Actions;

use App\Models\Market;
use Illuminate\Support\Facades\DB;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Ends the sale of a product in one market. A soft delete: carts still show its name there.
 */
final class RemoveProductListing
{
    public function __construct(private readonly AdminChangeLog $changeLog) {}

    public function execute(string $productId, Market $market): void
    {
        DB::transaction(function () use ($productId, $market): void {
            $productItem = ProductItem::query()->lockForUpdate()->findOrFail($productId);
            $oldValueMap = $this->changeLog->readValues($productItem);

            $productItem->productListings()->where('market_id', $market->id)->firstOrFail()->delete();
            $productItem->touch();
            $this->changeLog->recordSave($productItem, $oldValueMap);
        });
    }
}
