<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Enums\FilterValueType;
use App\Http\Requests\MarketListRequest;
use App\Services\ListFilterField;
use Modules\ProductCatalog\Services\ListingColumn;

/**
 * GET /v1/admin/products. "market" says which name, price and visibility a sort or filter means.
 */
final class ListAdminProductItemRequest extends MarketListRequest
{
    protected function getMarketFieldItems(): array
    {
        return ['price', 'name', 'is_offered'];
    }

    protected function getSortableFieldMap(): array
    {
        $market = $this->getMarket();

        return [
            'stock_quantity' => 'stock_quantity',
            'created_at' => 'created_at',
            ...$market === null ? [] : [
                'price' => ListingColumn::forPrice($market),
                'name' => ListingColumn::forName($market),
            ],
        ];
    }

    protected function getFilterFieldMap(): array
    {
        $market = $this->getMarket();

        return [
            'category_id' => new ListFilterField('category_id', FilterValueType::UuidValue),
            ...$market === null ? [] : [
                'is_offered' => new ListFilterField(ListingColumn::forOffer($market), FilterValueType::BooleanValue),
            ],
        ];
    }

    protected function getSearchColumnItems(): array
    {
        return [...$this->listMarkets()->map(ListingColumn::forName(...))->values()->all(), 'sku'];
    }

    protected function getIncludableRelationMap(): array
    {
        return ['category' => 'productCategory'];
    }
}
