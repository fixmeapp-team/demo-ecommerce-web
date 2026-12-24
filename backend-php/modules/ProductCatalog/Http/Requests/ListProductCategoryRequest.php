<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Enums\FilterValueType;
use App\Http\Requests\ListRequest;
use App\Services\CurrentMarket;
use App\Services\ListFilterField;

/**
 * GET /v1/categories.
 */
final class ListProductCategoryRequest extends ListRequest
{
    protected function getSortableFieldMap(): array
    {
        return ['position' => 'position', 'created_at' => 'created_at'];
    }

    protected function getDefaultSort(): string
    {
        return 'position';
    }

    protected function getFilterFieldMap(): array
    {
        return ['parent_id' => new ListFilterField('parent_id', FilterValueType::UuidValue, isNullable: true)];
    }

    protected function getScopeName(): string
    {
        return app(CurrentMarket::class)->read()->code;
    }
}
