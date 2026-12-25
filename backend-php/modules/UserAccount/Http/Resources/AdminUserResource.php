<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Resources;

use App\Http\Resources\BaseResource;
use Illuminate\Http\Request;
use Modules\UserAccount\Models\UserAccount;

/**
 * "AdminUser" in contracts/openapi.yaml: a user as admins see them.
 *
 * @property UserAccount $resource
 */
final class AdminUserResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            ...(new UserAccountResource($this->resource))->toArray($request),
            'blocked_at' => $this->formatTimestamp($this->resource->blocked_at),
            'blocked_reason' => $this->resource->blocked_reason,
            'has_second_step' => $this->resource->hasSecondStep(),
            'order_count' => $this->resource->orderCount,
        ];
    }
}
