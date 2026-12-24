<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Enums\FilterValueType;
use App\Enums\LanguageCode;
use App\Http\Requests\ListRequest;
use App\Services\FilterCondition;
use App\Services\ListFilterField;
use App\Services\TranslatedText;

/**
 * GET /v1/admin/categories.
 */
final class ListAdminProductCategoryRequest extends ListRequest
{
    protected function getSortableFieldMap(): array
    {
        return [
            'position' => 'position',
            'created_at' => 'created_at',
            'name' => TranslatedText::forRequestLanguage('name'),
        ];
    }

    protected function getDefaultSort(): string
    {
        return 'position';
    }

    protected function getFilterFieldMap(): array
    {
        return [
            'parent_id' => new ListFilterField('parent_id', FilterValueType::UuidValue, isNullable: true),
            'missing_language' => new ListFilterField('name', FilterValueType::EnumValue, array_column(LanguageCode::cases(), 'value'), filterOperator: FilterCondition::MISSING_TEXT_OPERATOR),
        ];
    }

    protected function getSearchColumnItems(): array
    {
        return [...TranslatedText::forEveryLanguage('name'), 'slug'];
    }
}
