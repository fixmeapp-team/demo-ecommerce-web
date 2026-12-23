<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Actions;

use App\Exceptions\InvalidFieldException;
use App\Services\FieldError;
use App\Services\UniqueFieldGuard;
use Illuminate\Support\Facades\DB;
use Modules\ProductCatalog\Models\ProductCategory;

/**
 * Creates or updates a category, keeping the tree one level deep: a parent has
 * no parent of its own, and a child has no child categories.
 */
final class SaveProductCategory
{
    /**
     * @param  array<string, mixed>  $attributeMap  Validated fields; those left out do not change.
     */
    public function execute(ProductCategory $productCategory, array $attributeMap): ProductCategory
    {
        return UniqueFieldGuard::run('slug', fn (): ProductCategory => DB::transaction(function () use ($productCategory, $attributeMap): ProductCategory {
            $productCategory->fill($attributeMap);

            if ($productCategory->parent_id !== null && $productCategory->isDirty('parent_id')) {
                $this->checkParentCategory($productCategory, $productCategory->parent_id);
            }

            $productCategory->save();

            return $productCategory;
        }));
    }

    /**
     * Locks both rows, so two requests cannot make each a child of the other.
     */
    private function checkParentCategory(ProductCategory $productCategory, string $parentId): void
    {
        $lockedCategoryItems = ProductCategory::query()
            ->whereKey(array_filter([$parentId, $productCategory->id ?? null]))
            ->orderBy('id')
            ->lockForUpdate()
            ->get();
        $parentCategory = $lockedCategoryItems->find($parentId);

        if ($parentCategory === null) {
            throw new InvalidFieldException(new FieldError('parent_id', 'not_found', (string) __('validation.exists', ['attribute' => 'parent_id'])));
        }

        $hasChildCategories = $productCategory->exists
            && ProductCategory::query()->where('parent_id', $productCategory->id)->exists();

        if ($parentCategory->parent_id !== null || $parentCategory->is($productCategory) || $hasChildCategories) {
            throw new InvalidFieldException(new FieldError('parent_id', 'too_deep', (string) __('problem.field_errors.too_deep')));
        }
    }
}
