<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Actions;

use App\Models\Market;
use Illuminate\Database\Eloquent\SoftDeletingScope;
use Illuminate\Support\Facades\DB;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ProductCatalog\Models\ProductListing;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Offers a product in one market, or replaces what is offered there. Other markets stay as they are.
 */
final class SaveProductListing
{
    public function __construct(private readonly AdminChangeLog $changeLog) {}

    /**
     * @param  array<string, mixed>  $attributeMap  The whole listing: a description left out is removed,
     *                                              and a listing is shown unless "is_active" says otherwise.
     */
    public function execute(string $productId, Market $market, array $attributeMap): ProductListing
    {
        return DB::transaction(function () use ($productId, $market, $attributeMap): ProductListing {
            // Everything that writes a listing locks its product first, as orders do.
            $productItem = ProductItem::query()->lockForUpdate()->findOrFail($productId);
            $oldValueMap = $this->changeLog->readValues($productItem);

            // One that was removed is still in the table, because carts point to it.
            $productListing = $productItem->productListings()->withoutGlobalScope(SoftDeletingScope::class)
                ->where('market_id', $market->id)->first() ?? new ProductListing(['product_id' => $productItem->id, 'market_id' => $market->id]);
            $productListing->fill([
                'name' => $attributeMap['name'],
                'description' => $attributeMap['description'] ?? null,
                'price' => $attributeMap['price'],
                'is_active' => $attributeMap['is_active'] ?? true,
            ]);
            $productListing->deleted_at = null;

            if ($productListing->isDirty() || ! $productListing->exists) {
                $productListing->save();
                $productItem->touch();
            }

            $this->changeLog->recordSave($productItem, $oldValueMap);

            return $productListing->setRelation('market', $market);
        });
    }
}
