<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Actions;

use Illuminate\Support\Facades\DB;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Takes a product out of the shop. A soft delete: past orders and carts still point to the row.
 */
final class DeleteProductItem
{
    public function __construct(private readonly AdminChangeLog $changeLog) {}

    public function execute(string $productId): void
    {
        DB::transaction(function () use ($productId): void {
            $productItem = ProductItem::query()->lockForUpdate()->findOrFail($productId);
            $productItem->delete();
            $this->changeLog->recordDelete($productItem);
        });
    }
}
