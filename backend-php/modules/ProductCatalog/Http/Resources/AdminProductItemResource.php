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
            ...(new ProductItemResource($this->resource))->resolve($request),
            'stock_quantity' => $this->resource->stock_quantity,
            'is_active' => $this->resource->is_active,
        ];
    }
}
