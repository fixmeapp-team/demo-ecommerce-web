<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Requests;

use Illuminate\Validation\Rule;
use Modules\UserAccount\Models\UserAccount;

/**
 * "UpdateMeRequest" in contracts/openapi.yaml: only the fields sent change.
 * Other fields, such as "email" and "roles", are ignored.
 */
final class UpdateProfileRequest extends BaseProfileRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'first_name' => ['bail', 'sometimes', 'required', 'string', 'max:255'],
            'last_name' => ['bail', 'sometimes', 'required', 'string', 'max:255'],
            ...$this->getOptionalFieldRules(Rule::unique(UserAccount::class, 'username')->ignore($this->user()?->getAuthIdentifier())),
        ];
    }
}
