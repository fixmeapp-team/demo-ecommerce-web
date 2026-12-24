<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Resources;

use App\Http\Resources\BaseResource;
use Illuminate\Http\Request;
use Modules\UserAccount\Models\UserAccount;

/**
 * "User" in contracts/openapi.yaml.
 *
 * @property UserAccount $resource
 */
final class UserAccountResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->resource->id,
            'username' => $this->resource->username,
            'first_name' => $this->resource->first_name,
            'middle_name' => $this->resource->middle_name,
            'last_name' => $this->resource->last_name,
            'email' => $this->resource->email,
            'phone' => $this->resource->phone,
            'phone_country_code' => $this->resource->phone_country_code,
            'roles' => $this->resource->accountRoles->pluck('code')->all(),
            'created_at' => $this->formatTimestamp($this->resource->created_at),
            'updated_at' => $this->formatTimestamp($this->resource->updated_at),
        ];
    }
}
