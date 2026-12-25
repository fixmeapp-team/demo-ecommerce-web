<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Http\Requests;

use App\Enums\FilterValueType;
use App\Http\Requests\MarketListRequest;
use App\Services\ListFilterField;
use Illuminate\Support\Facades\DB;
use Modules\OrderProcessing\Enums\OrderStatus;

/**
 * GET /v1/admin/orders. "market" shows only the orders of one market.
 */
final class ListAdminSalesOrderRequest extends MarketListRequest
{
    /**
     * Totals of two currencies cannot be compared.
     */
    protected function getMarketFieldItems(): array
    {
        return ['total'];
    }

    protected function getSortableFieldMap(): array
    {
        return ['created_at' => 'created_at', 'total' => 'total'];
    }

    protected function getFilterFieldMap(): array
    {
        return [
            'status' => new ListFilterField('status', FilterValueType::EnumValue, array_column(OrderStatus::cases(), 'value')),
            'user_id' => new ListFilterField('user_id', FilterValueType::UuidValue),
            'created_at' => new ListFilterField('created_at', FilterValueType::TimestampValue),
        ];
    }

    protected function getSearchColumnItems(): array
    {
        return ['code', DB::raw('(select users.email from users where users.id = orders.user_id)')];
    }

    protected function getIncludableRelationMap(): array
    {
        return ['customer' => 'customerAccount', 'items' => 'lineItems'];
    }
}
