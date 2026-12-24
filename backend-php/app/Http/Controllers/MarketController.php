<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Resources\MarketResource;
use App\Services\CurrentMarket;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * GET /v1/markets: where the shop sells. Always one page, with the default market first.
 */
final class MarketController extends BaseController
{
    public function listMarkets(Request $request, CurrentMarket $currentMarket): JsonResponse
    {
        return new JsonResponse([
            'items' => MarketResource::collection($currentMarket->listActive())->resolve($request),
            'next_cursor' => null,
            'has_more' => false,
        ]);
    }
}
