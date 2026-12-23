<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Resources;

use App\Http\Resources\BaseResource;
use Illuminate\Http\Request;
use Laravel\Sanctum\NewAccessToken;
use Modules\UserAccount\Models\UserAccount;

/**
 * "AuthToken" in contracts/openapi.yaml: a new token and the user it is for.
 * The plain token is only ever shown here; the database keeps its hash.
 *
 * @property NewAccessToken $resource
 */
final class AccessTokenResource extends BaseResource
{
    public function __construct(NewAccessToken $newAccessToken, private readonly UserAccount $userAccount)
    {
        parent::__construct($newAccessToken);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'access_token' => $this->resource->plainTextToken,
            'token_type' => 'bearer',
            'user' => (new UserAccountResource($this->userAccount))->resolve($request),
        ];
    }
}
