<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Requests;

use App\Http\Requests\BaseRequest;

/**
 * "LoginRequest" in contracts/openapi.yaml.
 */
final class LoginUserRequest extends BaseRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'email' => ['bail', 'required', 'string', 'email'],
            'password' => ['bail', 'required', 'string'],
        ];
    }
}
