<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Resources;

use App\Http\Resources\BaseResource;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * "SetupCode" in contracts/openapi.yaml: the only answer that shows the code.
 *
 * @property array{string, Carbon} $resource What CreateSetupCode returns.
 */
final class SetupCodeResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        [$plainCode, $expiryTime] = $this->resource;

        return ['setup_code' => $plainCode, 'expires_at' => $this->formatTimestamp($expiryTime)];
    }
}
