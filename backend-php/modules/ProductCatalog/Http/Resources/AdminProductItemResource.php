<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Resources;

use App\Http\Resources\BaseResource;
use Illuminate\Http\Request;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ProductCatalog\Models\ProductListing;

/**
 * "AdminProduct" in contracts/openapi.yaml: what is the same everywhere, and the
 * listing of each market. Load "productListings.market" first.
 *
 * @property ProductItem $resource
 */
final class AdminProductItemResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->resource->id,
            'category_id' => $this->resource->category_id,
            'sku' => $this->resource->sku,
            'is_in_stock' => $this->resource->stock_quantity > 0,
            'image_url' => $this->resource->image_url,
            'category' => new ProductCategoryResource($this->whenLoaded('productCategory')),
            'created_at' => $this->formatTimestamp($this->resource->created_at),
            'updated_at' => $this->formatTimestamp($this->resource->updated_at),
            'stock_quantity' => $this->resource->stock_quantity,
            'listings' => ProductListingResource::collection($this->resource->productListings->sortBy(
                fn (ProductListing $productListing): array => [$productListing->market->position, $productListing->market->id],
            )->values()),
        ];
    }
}
