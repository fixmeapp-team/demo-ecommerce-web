<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Controllers;

use App\Http\Controllers\BaseController;
use App\Services\CursorPaginator;
use Illuminate\Http\JsonResponse;
use Modules\ProductCatalog\Http\Requests\ListProductCategoryRequest;
use Modules\ProductCatalog\Http\Resources\ProductCategoryResource;
use Modules\ProductCatalog\Models\ProductCategory;

/**
 * /v1/categories: public, no token needed.
 */
final class ProductCategoryController extends BaseController
{
    public function listCategories(ListProductCategoryRequest $listRequest, CursorPaginator $cursorPaginator): JsonResponse
    {
        return $cursorPaginator->paginate(ProductCategory::query(), $listRequest->getListQuery())
            ->makeJsonResponse(ProductCategoryResource::class, $listRequest);
    }

    public function showCategory(string $categoryId): ProductCategoryResource
    {
        return new ProductCategoryResource(ProductCategory::query()->findOrFail($categoryId));
    }
}
