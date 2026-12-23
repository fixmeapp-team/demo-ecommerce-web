<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Http\Requests\BaseRequest;
use App\Rules\TranslatedTextRuleSet;
use Illuminate\Validation\Rule;
use Modules\ProductCatalog\Models\ProductCategory;

/**
 * "UpdateCategoryRequest" in contracts/openapi.yaml: only the fields sent
 * change, and only the languages sent inside "name".
 */
final class UpdateProductCategoryRequest extends BaseRequest
{
    private ?ProductCategory $productCategory = null;

    /**
     * The category in the path, or a 404.
     */
    public function getProductCategory(): ProductCategory
    {
        return $this->productCategory ??= ProductCategory::query()->findOrFail($this->route('category_id'));
    }

    /**
     * @return array<string, mixed>
     */
    public function getAttributeMap(): array
    {
        $attributeMap = $this->validated();

        if (isset($attributeMap['name'])) {
            $attributeMap['name'] = [...$this->getProductCategory()->name, ...$attributeMap['name']];
        }

        return $attributeMap;
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        $productCategory = $this->getProductCategory();

        return [
            'slug' => ['bail', 'sometimes', 'required', 'string', 'max:100', 'regex:'.ProductCategory::SLUG_PATTERN, Rule::unique(ProductCategory::class, 'slug')->ignoreModel($productCategory)],
            ...TranslatedTextRuleSet::make('name', ['sometimes', 'required'], $productCategory->name),
            'parent_id' => ['bail', 'sometimes', 'nullable', 'string', Rule::exists(ProductCategory::class, 'id')],
            'position' => ['bail', 'sometimes', 'required', 'integer:strict', 'min:0', 'max:'.ProductCategory::MAX_POSITION],
        ];
    }
}
