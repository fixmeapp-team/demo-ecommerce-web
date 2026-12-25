<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Http\Controllers;

use App\Http\Controllers\BaseController;
use App\Services\CurrentMarket;
use App\Services\CursorPaginator;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Modules\OrderProcessing\Actions\CancelOrder;
use Modules\OrderProcessing\Actions\PayOrder;
use Modules\OrderProcessing\Actions\PlaceOrder;
use Modules\OrderProcessing\Enums\CancelSource;
use Modules\OrderProcessing\Http\Requests\ListSalesOrderRequest;
use Modules\OrderProcessing\Http\Requests\PayOrderRequest;
use Modules\OrderProcessing\Http\Requests\PlaceOrderRequest;
use Modules\OrderProcessing\Http\Resources\SalesOrderResource;
use Modules\OrderProcessing\Models\SalesOrder;
use Modules\UserAccount\Models\UserAccount;

/**
 * /v1/me/orders: the signed-in user's own orders. Another user's order is a
 * 404, the same as one that does not exist.
 */
final class CustomerOrderController extends BaseController
{
    public function listOrders(ListSalesOrderRequest $listRequest, #[CurrentUser] UserAccount $currentUser, CursorPaginator $cursorPaginator): JsonResponse
    {
        return $cursorPaginator->paginate(SalesOrder::queryForUser($currentUser->id), $listRequest->getListQuery())
            ->makeJsonResponse(SalesOrderResource::class, $listRequest);
    }

    public function placeOrder(PlaceOrderRequest $placeRequest, #[CurrentUser] UserAccount $currentUser, PlaceOrder $placeOrder, CurrentMarket $currentMarket): JsonResponse
    {
        $salesOrder = $placeOrder->execute($currentUser->id, $currentMarket->read(), $placeRequest->getShippingAddress(), $placeRequest->validated('note'));

        return $this->makeOrderResource($salesOrder)
            ->toResponse($placeRequest)
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function showOrder(#[CurrentUser] UserAccount $currentUser, string $orderId): SalesOrderResource
    {
        return $this->makeOrderResource($this->findOwnOrder($currentUser, $orderId));
    }

    public function payOrder(PayOrderRequest $payRequest, #[CurrentUser] UserAccount $currentUser, PayOrder $payOrder, string $orderId): SalesOrderResource
    {
        $ownOrder = $this->findOwnOrder($currentUser, $orderId);

        return $this->makeOrderResource($payOrder->execute($ownOrder->id, $payRequest->getPaymentOutcome()));
    }

    public function cancelOrder(#[CurrentUser] UserAccount $currentUser, CancelOrder $cancelOrder, string $orderId): SalesOrderResource
    {
        $ownOrder = $this->findOwnOrder($currentUser, $orderId);

        return $this->makeOrderResource($cancelOrder->execute($ownOrder->id, CancelSource::Customer));
    }

    private function findOwnOrder(UserAccount $currentUser, string $orderId): SalesOrder
    {
        return SalesOrder::queryForUser($currentUser->id)->findOrFail($orderId);
    }

    private function makeOrderResource(SalesOrder $salesOrder): SalesOrderResource
    {
        return new SalesOrderResource($salesOrder->loadMissing('lineItems'));
    }
}
