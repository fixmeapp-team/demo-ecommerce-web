<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Actions;

use Illuminate\Support\Facades\DB;
use Modules\ProductCatalog\Exceptions\CategoryInUseException;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Deletes a category that nothing uses. Deleted products do not count: their
 * rows stay for past orders, without a category.
 */
final class DeleteProductCategory
{
    public function __construct(private readonly AdminChangeLog $changeLog) {}

    /**
     * @throws CategoryInUseException
     */
    public function execute(string $categoryId): void
    {
        DB::transaction(function () use ($categoryId): void {
            // The lock makes a product or child being added right now wait.
            $productCategory = ProductCategory::query()->lockForUpdate()->findOrFail($categoryId);

            if (ProductItem::query()->where('category_id', $categoryId)->exists()
                || ProductCategory::query()->where('parent_id', $categoryId)->exists()) {
                throw new CategoryInUseException;
            }

            ProductItem::onlyTrashed()->where('category_id', $categoryId)->update(['category_id' => null]);
            $productCategory->delete();
            $this->changeLog->recordDelete($productCategory);
        });
    }
}
