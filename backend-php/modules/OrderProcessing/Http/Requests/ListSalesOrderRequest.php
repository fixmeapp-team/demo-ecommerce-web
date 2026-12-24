<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Http\Requests;

use App\Enums\FilterValueType;
use App\Http\Requests\ListRequest;
use App\Services\ListFilterField;
use Modules\OrderProcessing\Enums\OrderStatus;

/**
 * GET /v1/me/orders.
 */
final class ListSalesOrderRequest extends ListRequest
{
    protected function getSortableFieldMap(): array
    {
        return ['created_at' => 'created_at', 'total' => 'total'];
    }

    protected function getFilterFieldMap(): array
    {
        return ['status' => new ListFilterField('status', FilterValueType::EnumValue, array_column(OrderStatus::cases(), 'value'))];
    }

    protected function getIncludableRelationMap(): array
    {
        return ['items' => 'lineItems'];
    }
}
