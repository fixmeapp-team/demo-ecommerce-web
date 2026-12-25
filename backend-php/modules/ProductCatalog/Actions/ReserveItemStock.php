<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Actions;

use App\Models\Market;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Facades\DB;
use Modules\ProductCatalog\Exceptions\ItemShortageException;
use Modules\ProductCatalog\Models\ProductItem;

/**
 * Takes stock for an order: all of it, or nothing. The product rows are locked
 * until the caller's transaction ends, always in id order, so two orders never
 * sell the same unit and never wait for each other in a circle.
 */
final class ReserveItemStock
{
    /**
     * @param  array<string, int>  $quantityMap  Product id => quantity.
     * @return Collection<int, ProductItem> The products as they were sold, each with its listing in the market.
     *
     * @throws ItemShortageException
     */
    public function execute(Market $market, array $quantityMap): Collection
    {
        return DB::transaction(function () use ($market, $quantityMap): Collection {
            $productItems = ProductItem::query()
                ->whereKey(array_keys($quantityMap))
                ->orderBy('id')
                ->lockForUpdate()
                ->get();
            // Locked as well: the price must be the one of now, not of when the transaction began.
            $productItems->load(['marketListing' => fn (HasOne $listingRelation) => $listingRelation->where('market_id', $market->id)->sharedLock()]);
            $remainingStockMap = $this->findShortages($productItems, $quantityMap);

            if ($remainingStockMap !== []) {
                throw new ItemShortageException($remainingStockMap);
            }

            foreach ($productItems as $productItem) {
                $productItem->decrement('stock_quantity', $quantityMap[$productItem->id]);
            }

            return $productItems;
        });
    }

    /**
     * @param  Collection<int, ProductItem>  $productItems
     * @param  array<string, int>  $quantityMap
     * @return array<string, int|null>
     */
    private function findShortages(Collection $productItems, array $quantityMap): array
    {
        $remainingStockMap = [];

        foreach ($quantityMap as $productId => $requestedQuantity) {
            $productItem = $productItems->find($productId);

            if ($productItem === null || ! $productItem->isPurchasable()) {
                $remainingStockMap[$productId] = null;
            } elseif ($productItem->stock_quantity < $requestedQuantity) {
                $remainingStockMap[$productId] = $productItem->stock_quantity;
            }
        }

        return $remainingStockMap;
    }
}
