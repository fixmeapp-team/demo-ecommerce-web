<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Resources;

use App\Http\Resources\BaseResource;
use Illuminate\Http\Request;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;

/**
 * "AdminSession" in contracts/openapi.yaml. Never shows the session's secret.
 *
 * @property UserAccount $resource
 */
final class AdminSessionResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var AdminSession $adminSession */
        $adminSession = $this->resource->currentAccessToken();

        return [
            'user' => (new UserAccountResource($this->resource))->toArray($request),
            'next_step' => $adminSession->findNextStep($this->resource)?->value,
            'expires_at' => $this->formatTimestamp($adminSession->expires_at),
            'latest_end_at' => $this->formatTimestamp($adminSession->findLatestEnd()),
        ];
    }
}
