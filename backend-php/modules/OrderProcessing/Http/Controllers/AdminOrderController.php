<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Http\Controllers;

use App\Http\Controllers\BaseController;
use App\Services\CursorPaginator;
use Illuminate\Http\JsonResponse;
use Modules\OrderProcessing\Actions\CancelOrder;
use Modules\OrderProcessing\Actions\DeliverOrder;
use Modules\OrderProcessing\Actions\ShipOrder;
use Modules\OrderProcessing\Enums\CancelSource;
use Modules\OrderProcessing\Http\Requests\ListAdminSalesOrderRequest;
use Modules\OrderProcessing\Http\Resources\SalesOrderResource;
use Modules\OrderProcessing\Models\SalesOrder;

/**
 * /v1/admin/orders: every customer's orders. Single orders always include
 * their items and customer.
 */
final class AdminOrderController extends BaseController
{
    public function listOrders(ListAdminSalesOrderRequest $listRequest, CursorPaginator $cursorPaginator): JsonResponse
    {
        return $cursorPaginator->paginate(SalesOrder::queryForMarket($listRequest->getMarket()), $listRequest->getListQuery())
            ->makeJsonResponse(SalesOrderResource::class, $listRequest);
    }

    public function showOrder(string $orderId): SalesOrderResource
    {
        return $this->makeOrderResource(SalesOrder::query()->findOrFail($orderId));
    }

    public function shipOrder(ShipOrder $shipOrder, string $orderId): SalesOrderResource
    {
        return $this->makeOrderResource($shipOrder->execute($orderId));
    }

    public function deliverOrder(DeliverOrder $deliverOrder, string $orderId): SalesOrderResource
    {
        return $this->makeOrderResource($deliverOrder->execute($orderId));
    }

    public function cancelOrder(CancelOrder $cancelOrder, string $orderId): SalesOrderResource
    {
        return $this->makeOrderResource($cancelOrder->execute($orderId, CancelSource::Admin));
    }

    private function makeOrderResource(SalesOrder $salesOrder): SalesOrderResource
    {
        return new SalesOrderResource($salesOrder->loadMissing(['lineItems', 'customerAccount']));
    }
}
