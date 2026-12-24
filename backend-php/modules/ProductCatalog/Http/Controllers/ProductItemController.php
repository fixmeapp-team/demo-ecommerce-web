<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Controllers;

use App\Http\Controllers\BaseController;
use App\Services\CurrentMarket;
use App\Services\CursorPaginator;
use Illuminate\Http\JsonResponse;
use Modules\ProductCatalog\Http\Requests\ListProductItemRequest;
use Modules\ProductCatalog\Http\Requests\ShowProductItemRequest;
use Modules\ProductCatalog\Http\Resources\ProductItemResource;
use Modules\ProductCatalog\Models\ProductItem;

/**
 * /v1/products: public, no token needed. Inactive and deleted products do not
 * exist here.
 */
final class ProductItemController extends BaseController
{
    public function listProducts(ListProductItemRequest $listRequest, CursorPaginator $cursorPaginator, CurrentMarket $currentMarket): JsonResponse
    {
        return $cursorPaginator->paginate(ProductItem::queryOffered($currentMarket->read()), $listRequest->getListQuery())
            ->makeJsonResponse(ProductItemResource::class, $listRequest);
    }

    public function showProduct(ShowProductItemRequest $showRequest, string $productId, CurrentMarket $currentMarket): ProductItemResource
    {
        $productItem = ProductItem::queryOffered($currentMarket->read())
            ->with($showRequest->getIncludeRelationItems())
            ->findOrFail($productId);

        return new ProductItemResource($productItem);
    }
}
