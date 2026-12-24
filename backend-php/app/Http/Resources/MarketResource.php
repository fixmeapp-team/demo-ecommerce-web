<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Market;
use Illuminate\Http\Request;

/**
 * "Market" in contracts/openapi.yaml.
 *
 * @property Market $resource
 */
final class MarketResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'code' => $this->resource->code,
            'name' => $this->resource->name,
            'locale' => $this->resource->locale,
            'currency' => $this->resource->currency->value,
            'country_code' => $this->resource->country_code,
            'is_default' => $this->resource->is_default,
        ];
    }
}
