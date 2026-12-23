<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Enums\FilterValueType;
use App\Http\Requests\ListRequest;
use App\Services\ListFilterField;
use App\Services\TranslatedText;

/**
 * GET /v1/admin/products.
 */
final class ListAdminProductItemRequest extends ListRequest
{
    protected function getSortableFieldMap(): array
    {
        return [
            'price' => 'price',
            'stock_quantity' => 'stock_quantity',
            'created_at' => 'created_at',
            'name' => TranslatedText::forRequestLanguage('name'),
        ];
    }

    protected function getFilterFieldMap(): array
    {
        return [
            'is_active' => new ListFilterField('is_active', FilterValueType::BooleanValue),
            'category_id' => new ListFilterField('category_id', FilterValueType::UuidValue),
        ];
    }

    protected function getSearchColumnItems(): array
    {
        return [...TranslatedText::forEveryLanguage('name'), 'sku'];
    }

    protected function getIncludableRelationMap(): array
    {
        return ['category' => 'productCategory'];
    }
}
