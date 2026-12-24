<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Enums\FilterValueType;
use App\Http\Requests\ListRequest;
use App\Models\Market;
use App\Services\CurrentMarket;
use App\Services\ListFilterField;
use Modules\ProductCatalog\Services\ListingColumn;

/**
 * GET /v1/products.
 */
final class ListProductItemRequest extends ListRequest
{
    protected function getSortableFieldMap(): array
    {
        return [
            'price' => ListingColumn::forPrice($this->getMarket()),
            'created_at' => 'created_at',
            'name' => ListingColumn::forName($this->getMarket()),
        ];
    }

    protected function getFilterFieldMap(): array
    {
        return [
            'category_id' => new ListFilterField('category_id', FilterValueType::UuidValue),
            'price' => new ListFilterField(ListingColumn::forPrice($this->getMarket()), FilterValueType::IntegerValue, minimumValue: 0),
        ];
    }

    protected function getSearchColumnItems(): array
    {
        return [ListingColumn::forName($this->getMarket()), 'sku'];
    }

    protected function getIncludableRelationMap(): array
    {
        return ['category' => 'productCategory'];
    }

    protected function getScopeName(): string
    {
        return $this->getMarket()->code;
    }

    private function getMarket(): Market
    {
        return app(CurrentMarket::class)->read();
    }
}
