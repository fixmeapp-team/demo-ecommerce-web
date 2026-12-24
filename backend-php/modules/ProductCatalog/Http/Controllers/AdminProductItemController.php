<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Controllers;

use App\Http\Controllers\BaseController;
use App\Services\CursorPaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Modules\ProductCatalog\Actions\DeleteProductItem;
use Modules\ProductCatalog\Actions\SaveProductItem;
use Modules\ProductCatalog\Http\Requests\CreateProductItemRequest;
use Modules\ProductCatalog\Http\Requests\ListAdminProductItemRequest;
use Modules\ProductCatalog\Http\Requests\ShowProductItemRequest;
use Modules\ProductCatalog\Http\Requests\UpdateProductItemRequest;
use Modules\ProductCatalog\Http\Resources\AdminProductItemResource;
use Modules\ProductCatalog\Models\ProductItem;

/**
 * /v1/admin/products: products that no market shows too, deleted ones never. The
 * routes let admins in only (admin).
 */
final class AdminProductItemController extends BaseController
{
    public function listProducts(ListAdminProductItemRequest $listRequest, CursorPaginator $cursorPaginator): JsonResponse
    {
        return $cursorPaginator->paginate(ProductItem::query()->with('productListings.market'), $listRequest->getListQuery())
            ->makeJsonResponse(AdminProductItemResource::class, $listRequest);
    }

    public function createProduct(CreateProductItemRequest $createRequest, SaveProductItem $saveProductItem): JsonResponse
    {
        $productItem = $saveProductItem->execute(new ProductItem, $createRequest->safe()->except('listings'), $createRequest->validated('listings'));

        return (new AdminProductItemResource($productItem->load('productListings.market')))
            ->toResponse($createRequest)
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function showProduct(ShowProductItemRequest $showRequest, string $productId): AdminProductItemResource
    {
        $productItem = ProductItem::query()
            ->with(['productListings.market', ...$showRequest->getIncludeRelationItems()])
            ->findOrFail($productId);

        return new AdminProductItemResource($productItem);
    }

    public function updateProduct(UpdateProductItemRequest $updateRequest, SaveProductItem $saveProductItem): AdminProductItemResource
    {
        return new AdminProductItemResource(
            $saveProductItem->execute($updateRequest->getProductItem(), $updateRequest->validated())->load('productListings.market'),
        );
    }

    public function deleteProduct(string $productId, DeleteProductItem $deleteProductItem): Response
    {
        $deleteProductItem->execute($productId);

        return response()->noContent();
    }
}
