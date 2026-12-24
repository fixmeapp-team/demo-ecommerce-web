<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Resources;

use App\Http\Resources\BaseResource;
use Illuminate\Http\Request;
use Modules\UserAccount\Models\AdminChange;

/**
 * "AdminChange" in contracts/openapi.yaml.
 *
 * @property AdminChange $resource
 */
final class AdminChangeResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->resource->id,
            'action' => $this->resource->action,
            'admin' => $this->resource->adminAccount?->only(['id', 'first_name', 'middle_name', 'last_name', 'email']),
            'target_type' => $this->resource->target_type,
            'target_id' => $this->resource->target_id,
            'target_label' => $this->resource->target_label,
            // An empty map must be {} in JSON, not [].
            'changed_fields' => (object) $this->resource->changed_fields,
            'ip_address' => $this->resource->ip_address,
            'trace_id' => $this->resource->trace_id,
            'created_at' => $this->formatTimestamp($this->resource->created_at),
        ];
    }
}
