<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Resources;

use App\Http\Resources\BaseResource;
use Illuminate\Http\Request;
use Modules\ProductCatalog\Models\ProductCategory;

/**
 * "Category" in contracts/openapi.yaml.
 *
 * @property ProductCategory $resource
 */
final class ProductCategoryResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->resource->id,
            'slug' => $this->resource->slug,
            'name' => $this->resource->name,
            'parent_id' => $this->resource->parent_id,
            'position' => $this->resource->position,
            'created_at' => $this->formatTimestamp($this->resource->created_at),
            'updated_at' => $this->formatTimestamp($this->resource->updated_at),
        ];
    }
}
