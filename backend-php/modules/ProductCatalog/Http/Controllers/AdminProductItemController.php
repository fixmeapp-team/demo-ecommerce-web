<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Controllers;

use App\Http\Controllers\BaseController;
use App\Services\CursorPaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Modules\ProductCatalog\Actions\SaveProductItem;
use Modules\ProductCatalog\Http\Requests\CreateProductItemRequest;
use Modules\ProductCatalog\Http\Requests\ListAdminProductItemRequest;
use Modules\ProductCatalog\Http\Requests\ShowProductItemRequest;
use Modules\ProductCatalog\Http\Requests\UpdateProductItemRequest;
use Modules\ProductCatalog\Http\Resources\AdminProductItemResource;
use Modules\ProductCatalog\Models\ProductItem;

/**
 * /v1/admin/products: inactive products too, deleted ones never. The routes
 * let admins in only (role:admin).
 */
final class AdminProductItemController extends BaseController
{
    public function listProducts(ListAdminProductItemRequest $listRequest, CursorPaginator $cursorPaginator): JsonResponse
    {
        return $cursorPaginator->paginate(ProductItem::query(), $listRequest->getListQuery())
            ->makeJsonResponse(AdminProductItemResource::class, $listRequest);
    }

    public function createProduct(CreateProductItemRequest $createRequest, SaveProductItem $saveProductItem): JsonResponse
    {
        $productItem = $saveProductItem->execute(new ProductItem, $createRequest->validated());

        return (new AdminProductItemResource($productItem))
            ->toResponse($createRequest)
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function showProduct(ShowProductItemRequest $showRequest, string $productId): AdminProductItemResource
    {
        $productItem = ProductItem::query()
            ->with($showRequest->getIncludeRelationItems())
            ->findOrFail($productId);

        return new AdminProductItemResource($productItem);
    }

    public function updateProduct(UpdateProductItemRequest $updateRequest, SaveProductItem $saveProductItem): AdminProductItemResource
    {
        return new AdminProductItemResource(
            $saveProductItem->execute($updateRequest->getProductItem(), $updateRequest->getAttributeMap()),
        );
    }

    /**
     * A soft delete: past orders and carts still point to the row.
     */
    public function deleteProduct(string $productId): Response
    {
        ProductItem::query()->findOrFail($productId)->delete();

        return response()->noContent();
    }
}
