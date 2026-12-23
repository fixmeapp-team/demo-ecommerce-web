<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Controllers;

use App\Http\Controllers\BaseController;
use App\Services\CursorPaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Modules\ProductCatalog\Actions\DeleteProductCategory;
use Modules\ProductCatalog\Actions\SaveProductCategory;
use Modules\ProductCatalog\Http\Requests\CreateProductCategoryRequest;
use Modules\ProductCatalog\Http\Requests\ListAdminProductCategoryRequest;
use Modules\ProductCatalog\Http\Requests\UpdateProductCategoryRequest;
use Modules\ProductCatalog\Http\Resources\ProductCategoryResource;
use Modules\ProductCatalog\Models\ProductCategory;

/**
 * /v1/admin/categories. The routes let admins in only (role:admin).
 */
final class AdminProductCategoryController extends BaseController
{
    public function listCategories(ListAdminProductCategoryRequest $listRequest, CursorPaginator $cursorPaginator): JsonResponse
    {
        return $cursorPaginator->paginate(ProductCategory::query(), $listRequest->getListQuery())
            ->makeJsonResponse(ProductCategoryResource::class, $listRequest);
    }

    public function createCategory(CreateProductCategoryRequest $createRequest, SaveProductCategory $saveProductCategory): JsonResponse
    {
        $productCategory = $saveProductCategory->execute(new ProductCategory, $createRequest->validated());

        return (new ProductCategoryResource($productCategory))
            ->toResponse($createRequest)
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function updateCategory(UpdateProductCategoryRequest $updateRequest, SaveProductCategory $saveProductCategory): ProductCategoryResource
    {
        return new ProductCategoryResource(
            $saveProductCategory->execute($updateRequest->getProductCategory(), $updateRequest->getAttributeMap()),
        );
    }

    public function deleteCategory(string $categoryId, DeleteProductCategory $deleteProductCategory): Response
    {
        $deleteProductCategory->execute($categoryId);

        return response()->noContent();
    }
}
