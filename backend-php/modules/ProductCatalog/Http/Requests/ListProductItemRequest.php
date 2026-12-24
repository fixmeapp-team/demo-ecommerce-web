<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Enums\FilterValueType;
use App\Http\Requests\ListRequest;
use App\Services\ListFilterField;
use App\Services\TranslatedText;

/**
 * GET /v1/products.
 */
final class ListProductItemRequest extends ListRequest
{
    protected function getSortableFieldMap(): array
    {
        return [
            'price' => 'price',
            'created_at' => 'created_at',
            'name' => TranslatedText::forRequestLanguage('name'),
        ];
    }

    protected function getFilterFieldMap(): array
    {
        return [
            'category_id' => new ListFilterField('category_id', FilterValueType::UuidValue),
            'price' => new ListFilterField('price', FilterValueType::IntegerValue, minimumValue: 0),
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
