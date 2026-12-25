<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Actions;

use App\Exceptions\InvalidFieldException;
use App\Services\DefaultLanguage;
use App\Services\FieldError;
use App\Services\UniqueFieldGuard;
use Illuminate\Support\Facades\DB;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Creates or updates a category, keeping the tree one level deep: a parent has
 * no parent of its own, and a child has no child categories. An update works
 * on the row as it is now, not as it was when the request was validated.
 */
final class SaveProductCategory
{
    public function __construct(
        private readonly DefaultLanguage $defaultLanguage,
        private readonly AdminChangeLog $changeLog,
    ) {}

    /**
     * @param  array<string, mixed>  $attributeMap  Validated fields; those left out do not change, nor do
     *                                              the languages left out of "name".
     */
    public function execute(ProductCategory $productCategory, array $attributeMap): ProductCategory
    {
        return UniqueFieldGuard::run(['slug'], fn (): ProductCategory => DB::transaction(function () use ($productCategory, $attributeMap): ProductCategory {
            $this->defaultLanguage->lock();

            // Both rows at once and in id order, so two requests can neither make each
            // a child of the other nor wait for each other forever.
            $lockedCategoryItems = ProductCategory::query()
                ->whereKey(array_filter([$attributeMap['parent_id'] ?? null, $productCategory->id ?? null]))
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if ($productCategory->exists) {
                $productCategory = $lockedCategoryItems->findOrFail($productCategory->id);
            }

            $oldValueMap = $productCategory->exists ? $this->changeLog->readValues($productCategory) : null;

            if (isset($attributeMap['name'])) {
                $attributeMap['name'] = [...$productCategory->getAttribute('name') ?? [], ...$attributeMap['name']];
            }

            $productCategory->fill($attributeMap);
            $this->defaultLanguage->requireText('name', $productCategory->name);

            if ($productCategory->parent_id !== null && $productCategory->isDirty('parent_id')) {
                $this->checkParentCategory($productCategory, $lockedCategoryItems->find($productCategory->parent_id));
            }

            $productCategory->save();
            $this->changeLog->recordSave($productCategory, $oldValueMap);

            return $productCategory;
        }));
    }

    private function checkParentCategory(ProductCategory $productCategory, ?ProductCategory $parentCategory): void
    {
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
