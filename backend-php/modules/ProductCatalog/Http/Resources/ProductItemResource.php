<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Resources;

use App\Http\Resources\BaseResource;
use App\Services\CurrentMarket;
use Illuminate\Http\Request;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ProductCatalog\Models\ProductListing;

/**
 * "Product" in contracts/openapi.yaml: what shoppers see. It says whether the
 * product is in stock, never how many are left.
 *
 * @property ProductItem $resource
 */
final class ProductItemResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $currentMarket = app(CurrentMarket::class)->read();
        /** @var ProductListing $productListing */
        $productListing = $this->resource->marketListing;

        return [
            'id' => $this->resource->id,
            'category_id' => $this->resource->category_id,
            'sku' => $this->resource->sku,
            'name' => $productListing->name,
            'description' => $productListing->description,
            'price' => $productListing->price,
            'currency' => $currentMarket->currency->value,
            'is_in_stock' => $this->resource->stock_quantity > 0,
            'image_url' => $this->resource->image_url,
            // Null when the category has no name in the market's language: it is not listed there either.
            'category' => $this->whenLoaded('productCategory', fn (?ProductCategory $productCategory): ?ProductCategoryResource => $productCategory?->isNamedIn($currentMarket) === true
                ? new ProductCategoryResource($productCategory)
                : null),
            'created_at' => $this->formatTimestamp($this->resource->created_at),
            'updated_at' => $this->formatTimestamp($this->resource->updated_at),
        ];
    }
}
