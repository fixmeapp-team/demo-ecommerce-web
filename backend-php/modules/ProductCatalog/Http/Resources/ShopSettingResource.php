<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Resources;

use App\Http\Resources\BaseResource;
use App\Models\ShopSetting;
use Illuminate\Http\Request;

/**
 * "ShopSettings" in contracts/openapi.yaml.
 *
 * @property ShopSetting $resource
 */
final class ShopSettingResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'default_language' => $this->resource->default_language->value,
            'updated_at' => $this->formatTimestamp($this->resource->updated_at),
        ];
    }
}
