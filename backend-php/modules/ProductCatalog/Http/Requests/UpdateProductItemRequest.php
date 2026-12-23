<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Enums\CurrencyCode;
use App\Http\Requests\BaseRequest;
use App\Rules\NotSupported;
use App\Rules\TranslatedTextRuleSet;
use Illuminate\Validation\Rule;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;

/**
 * "UpdateProductRequest" in contracts/openapi.yaml: only the fields sent
 * change, and only the languages sent inside "name" and "description".
 */
final class UpdateProductItemRequest extends BaseRequest
{
    private ?ProductItem $productItem = null;

    /**
     * The product in the path, or a 404.
     */
    public function getProductItem(): ProductItem
    {
        return $this->productItem ??= ProductItem::query()->findOrFail($this->route('product_id'));
    }

    /**
     * @return array<string, mixed>
     */
    public function getAttributeMap(): array
    {
        $attributeMap = $this->validated();
        $productItem = $this->getProductItem();

        if (isset($attributeMap['name'])) {
            $attributeMap['name'] = [...$productItem->name, ...$attributeMap['name']];
        }

        if (isset($attributeMap['description'])) {
            $attributeMap['description'] = [...$productItem->description ?? [], ...$attributeMap['description']];
        }

        return $attributeMap;
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        $productItem = $this->getProductItem();

        return [
            'category_id' => ['bail', 'sometimes', 'required', 'string', Rule::exists(ProductCategory::class, 'id')],
            'sku' => ['bail', 'sometimes', 'required', 'string', 'max:64', Rule::unique(ProductItem::class, 'sku')->ignoreModel($productItem)],
            ...TranslatedTextRuleSet::make('name', ['sometimes', 'required'], $productItem->name),
            ...TranslatedTextRuleSet::make('description', ['sometimes', 'required'], $productItem->description ?? []),
            'price' => ['bail', 'sometimes', 'required', 'integer:strict', 'min:0', 'max:'.ProductItem::MAX_PRICE],
            'currency' => ['bail', 'sometimes', 'required', new NotSupported(array_column(CurrencyCode::cases(), 'value'))],
            'stock_quantity' => ['bail', 'sometimes', 'required', 'integer:strict', 'min:0', 'max:'.ProductItem::MAX_STOCK_QUANTITY],
            'image_url' => ['bail', 'sometimes', 'nullable', 'string', 'url:http,https', 'max:2048'],
            'is_active' => ['bail', 'sometimes', 'required', 'boolean:strict'],
        ];
    }
}
