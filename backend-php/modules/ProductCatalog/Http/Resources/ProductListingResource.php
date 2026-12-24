<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Resources;

use App\Http\Resources\BaseResource;
use Illuminate\Http\Request;
use Modules\ProductCatalog\Models\ProductListing;

/**
 * "ProductListing" in contracts/openapi.yaml, for admins. Load its market first.
 *
 * @property ProductListing $resource
 */
final class ProductListingResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'market_code' => $this->resource->market->code,
            'name' => $this->resource->name,
            'description' => $this->resource->description,
            'price' => $this->resource->price,
            'currency' => $this->resource->market->currency->value,
            'is_active' => $this->resource->is_active,
            'created_at' => $this->formatTimestamp($this->resource->created_at),
            'updated_at' => $this->formatTimestamp($this->resource->updated_at),
        ];
    }
}
