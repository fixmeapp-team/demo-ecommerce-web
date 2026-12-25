<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Resources;

use App\Http\Resources\BaseResource;
use Illuminate\Http\Request;
use Modules\ProductCatalog\Models\ProductItem;

/**
 * "AdminProduct" in contracts/openapi.yaml: everything shoppers see, plus the
 * exact stock and whether the product is active.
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
            'name' => $this->resource->name,
            'description' => $this->resource->description,
            'price' => $this->resource->price,
            'currency' => $this->resource->currency->value,
            'is_in_stock' => $this->resource->stock_quantity > 0,
            'image_url' => $this->resource->image_url,
            'category' => new ProductCategoryResource($this->whenLoaded('productCategory')),
            'created_at' => $this->formatTimestamp($this->resource->created_at),
            'updated_at' => $this->formatTimestamp($this->resource->updated_at),
            'stock_quantity' => $this->resource->stock_quantity,
            'is_active' => $this->resource->is_active,
        ];
    }
}
