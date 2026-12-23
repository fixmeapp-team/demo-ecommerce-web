<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Requests;

use App\Http\Requests\BaseRequest;
use App\Rules\InvalidPhone;

/**
 * "UpdateMeRequest" in contracts/openapi.yaml: only the fields sent change.
 * Other fields, such as "email" and "role", are ignored.
 */
final class UpdateProfileRequest extends BaseRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'name' => ['bail', 'sometimes', 'required', 'string', 'max:100'],
            'phone' => ['bail', 'sometimes', 'nullable', 'string', new InvalidPhone],
        ];
    }
}
