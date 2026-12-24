<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Requests;

use App\Http\Requests\BaseRequest;

/**
 * "ConfirmPasswordRequest" in contracts/openapi.yaml.
 */
final class ConfirmPasswordRequest extends BaseRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return ['password' => ['bail', 'required', 'string']];
    }
}
