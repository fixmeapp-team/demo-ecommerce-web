<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Actions;

use Illuminate\Support\Facades\DB;
use Modules\ProductCatalog\Models\ProductItem;

/**
 * Puts the stock of a canceled order back, also on products that were
 * deactivated or deleted since. In id order, like ReserveItemStock. The stock
 * stops at the largest value of its column: a full stock must not make an
 * order impossible to cancel.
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
                $largestOldQuantity = ProductItem::MAX_STOCK_QUANTITY - $returnedQuantity;

                ProductItem::withTrashed()->whereKey($productId)->update(['stock_quantity' => DB::raw(sprintf(
                    'case when stock_quantity > %d then %d else stock_quantity + %d end',
                    $largestOldQuantity,
                    ProductItem::MAX_STOCK_QUANTITY,
                    $returnedQuantity,
                ))]);
            }
        });
    }
}
