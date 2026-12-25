<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Resources;

use App\Http\Resources\BaseResource;
use App\Http\Resources\MarketResource;
use App\Models\Market;
use Illuminate\Http\Request;

/**
 * "AdminMarket" in contracts/openapi.yaml.
 *
 * @property Market $resource
 */
final class AdminMarketResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            ...(new MarketResource($this->resource))->toArray($request),
            'is_active' => $this->resource->is_active,
            'position' => $this->resource->position,
            'updated_at' => $this->formatTimestamp($this->resource->updated_at),
        ];
    }
}
