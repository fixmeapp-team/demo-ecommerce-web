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
 * "CreateProductRequest" in contracts/openapi.yaml.
 */
final class CreateProductItemRequest extends BaseRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'category_id' => ['bail', 'required', 'string', Rule::exists(ProductCategory::class, 'id')],
            // Deleted products keep their SKU, so they count too.
            'sku' => ['bail', 'required', 'string', 'max:64', Rule::unique(ProductItem::class, 'sku')],
            ...TranslatedTextRuleSet::make('name', ['required']),
            ...TranslatedTextRuleSet::make('description', ['sometimes', 'required']),
            'price' => ['bail', 'required', 'integer:strict', 'min:0', 'max:'.ProductItem::MAX_PRICE],
            'currency' => ['bail', 'required', new NotSupported(array_column(CurrencyCode::cases(), 'value'))],
            'stock_quantity' => ['bail', 'required', 'integer:strict', 'min:0', 'max:'.ProductItem::MAX_STOCK_QUANTITY],
            'image_url' => ['bail', 'nullable', 'string', 'url:http,https', 'max:2048'],
            'is_active' => ['bail', 'sometimes', 'required', 'boolean:strict'],
        ];
    }
}
