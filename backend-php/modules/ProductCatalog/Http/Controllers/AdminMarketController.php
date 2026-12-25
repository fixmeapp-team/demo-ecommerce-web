<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Controllers;

use App\Http\Controllers\BaseController;
use App\Models\Market;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Modules\ProductCatalog\Actions\ChangeMarket;
use Modules\ProductCatalog\Http\Requests\UpdateMarketRequest;
use Modules\ProductCatalog\Http\Resources\AdminMarketResource;

/**
 * /v1/admin/markets, with those that are switched off. The routes let admins in only (admin).
 */
final class AdminMarketController extends BaseController
{
    public function listMarkets(Request $request): JsonResponse
    {
        return new JsonResponse([
            'items' => AdminMarketResource::collection(Market::query()->orderBy('position')->orderBy('id')->get())->resolve($request),
            'next_cursor' => null,
            'has_more' => false,
        ]);
    }

    public function updateMarket(UpdateMarketRequest $updateRequest, ChangeMarket $changeMarket): AdminMarketResource
    {
        return new AdminMarketResource($changeMarket->execute($updateRequest->getMarket(), $updateRequest->validated()));
    }
}
