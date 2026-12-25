<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Controllers;

use App\Http\Controllers\BaseController;
use App\Models\Market;
use Illuminate\Http\Response;
use Modules\ProductCatalog\Actions\RemoveProductListing;
use Modules\ProductCatalog\Actions\SaveProductListing;
use Modules\ProductCatalog\Http\Requests\SaveProductListingRequest;
use Modules\ProductCatalog\Http\Resources\ProductListingResource;

/**
 * /v1/admin/products/{product_id}/listings/{market_code}: one product in one market.
 */
final class AdminProductListingController extends BaseController
{
    public function saveListing(SaveProductListingRequest $saveRequest, string $productId, SaveProductListing $saveProductListing): ProductListingResource
    {
        $productListing = $saveProductListing->execute($productId, $saveRequest->getMarket(), $saveRequest->validated());
        // A new one would answer 201: this address answers the same, whether the listing was there or not.
        $productListing->wasRecentlyCreated = false;

        return new ProductListingResource($productListing);
    }

    public function removeListing(string $productId, string $marketCode, RemoveProductListing $removeProductListing): Response
    {
        $removeProductListing->execute($productId, Market::query()->where('code', $marketCode)->firstOrFail());

        return response()->noContent();
    }
}
