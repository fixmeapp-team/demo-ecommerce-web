<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Actions;

use Illuminate\Support\Facades\DB;
use Modules\ProductCatalog\Models\ProductItem;

/**
 * Puts the stock of a canceled order back, also on products that were
 * deactivated or deleted since. In id order, like ReserveItemStock.
 */
final class RestoreItemStock
{
    /**
     * @param  array<string, int>  $quantityMap  Product id => quantity.
     */
    public function execute(array $quantityMap): void
    {
        ksort($quantityMap, SORT_STRING);

        DB::transaction(function () use ($quantityMap): void {
            foreach ($quantityMap as $productId => $returnedQuantity) {
                ProductItem::withTrashed()->whereKey($productId)->increment('stock_quantity', $returnedQuantity);
            }
        });
    }
}
