<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Actions;

use App\Exceptions\InvalidFieldException;
use App\Services\DefaultLanguage;
use App\Services\FieldError;
use App\Services\UniqueFieldGuard;
use Illuminate\Support\Facades\DB;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Creates or updates a product. An update works on the row as it is now, not
 * as it was when the request was validated, so it neither undoes nor misses
 * what a sale or another admin changed in between.
 */
final class SaveProductItem
{
    public function __construct(
        private readonly DefaultLanguage $defaultLanguage,
        private readonly AdminChangeLog $changeLog,
    ) {}

    /**
     * @param  array<string, mixed>  $attributeMap  Validated fields; those left out do not change, nor do
     *                                              the languages left out of "name" and "description".
     */
    public function execute(ProductItem $productItem, array $attributeMap): ProductItem
    {
        return UniqueFieldGuard::run(['sku'], fn (): ProductItem => DB::transaction(function () use ($productItem, $attributeMap): ProductItem {
            $this->defaultLanguage->lock();

            // The category first, then the product: DeleteProductCategory locks in the same order.
            if (isset($attributeMap['category_id'])) {
                $attributeMap['category_id'] = $this->lockCategory($attributeMap['category_id'])->id;
            }

            if ($productItem->exists) {
                $productItem = ProductItem::query()->lockForUpdate()->findOrFail($productItem->id);
            }

            $oldValueMap = $productItem->exists ? $this->changeLog->readValues($productItem) : null;

            foreach (['name', 'description'] as $fieldName) {
                if (isset($attributeMap[$fieldName])) {
                    $attributeMap[$fieldName] = [...$productItem->getAttribute($fieldName) ?? [], ...$attributeMap[$fieldName]];
                }
            }

            $productItem->fill($attributeMap);

            // A hidden product may miss it: it does not stop a change of the default language.
            if ($productItem->is_active) {
                $this->defaultLanguage->requireText('name', $productItem->name);
            }

            $productItem->save();
            $this->changeLog->recordSave($productItem, $oldValueMap);

            return $productItem;
        }));
    }

    /**
     * The category may have been deleted since the request was validated.
     */
    private function lockCategory(string $categoryId): ProductCategory
    {
        return ProductCategory::query()->sharedLock()->find($categoryId)
            ?? throw new InvalidFieldException(new FieldError('category_id', 'not_found', (string) __('validation.exists', ['attribute' => 'category_id'])));
    }
}
