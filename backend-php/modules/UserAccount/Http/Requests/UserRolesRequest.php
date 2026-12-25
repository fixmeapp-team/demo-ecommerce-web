<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Requests;

use App\Http\Requests\BaseRequest;
use App\Rules\NotSupported;
use Modules\UserAccount\Enums\RoleCode;

/**
 * "UserRolesRequest" in contracts/openapi.yaml.
 */
final class UserRolesRequest extends BaseRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'roles' => ['bail', 'required', 'array', 'list'],
            'roles.*' => ['bail', 'required', 'string', new NotSupported(array_column(RoleCode::cases(), 'value'))],
        ];
    }
}
