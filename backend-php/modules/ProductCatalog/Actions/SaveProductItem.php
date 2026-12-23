<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Actions;

use App\Exceptions\InvalidFieldException;
use App\Services\FieldError;
use App\Services\UniqueFieldGuard;
use Illuminate\Support\Facades\DB;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;

/**
 * Creates or updates a product. Only the fields that changed are written, so
 * an admin editing the price does not undo a sale's stock change.
 */
final class SaveProductItem
{
    /**
     * @param  array<string, mixed>  $attributeMap  Validated fields; those left out do not change.
     */
    public function execute(ProductItem $productItem, array $attributeMap): ProductItem
    {
        return UniqueFieldGuard::run('sku', fn (): ProductItem => DB::transaction(function () use ($productItem, $attributeMap): ProductItem {
            $productItem->fill($attributeMap);

            // The category may have been deleted since the request was validated.
            if ($productItem->isDirty('category_id')
                && ProductCategory::query()->sharedLock()->find($productItem->category_id) === null) {
                throw new InvalidFieldException(new FieldError('category_id', 'not_found', (string) __('validation.exists', ['attribute' => 'category_id'])));
            }

            $productItem->save();

            return $productItem;
        }));
    }
}
