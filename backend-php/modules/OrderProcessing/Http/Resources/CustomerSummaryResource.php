<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Http\Resources;

use App\Http\Resources\BaseResource;
use Illuminate\Http\Request;
use Modules\UserAccount\Models\UserAccount;

/**
 * "CustomerSummary" in contracts/openapi.yaml: who placed an order, for admins.
 *
 * @property UserAccount $resource
 */
final class CustomerSummaryResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->resource->id,
            'first_name' => $this->resource->first_name,
            'middle_name' => $this->resource->middle_name,
            'last_name' => $this->resource->last_name,
            'email' => $this->resource->email,
            'phone' => $this->resource->phone,
            'phone_country_code' => $this->resource->phone_country_code,
        ];
    }
}
