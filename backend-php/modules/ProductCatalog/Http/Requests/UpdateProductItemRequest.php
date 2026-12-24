<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Http\Requests\BaseRequest;
use Illuminate\Validation\Rule;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;

/**
 * "UpdateProductRequest" in contracts/openapi.yaml: only the fields sent
 * change. Name and price belong to a listing (SaveProductListingRequest).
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
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        $productItem = $this->getProductItem();

        return [
            'category_id' => ['bail', 'sometimes', 'required', 'string', Rule::exists(ProductCategory::class, 'id')],
            'sku' => ['bail', 'sometimes', 'required', 'string', 'max:64', Rule::unique(ProductItem::class, 'sku')->ignoreModel($productItem)],
            'stock_quantity' => ['bail', 'sometimes', 'required', 'integer:strict', 'min:0', 'max:'.ProductItem::MAX_STOCK_QUANTITY],
            'image_url' => ['bail', 'sometimes', 'nullable', 'string', 'url:http,https', 'max:2048'],
        ];
    }
}
