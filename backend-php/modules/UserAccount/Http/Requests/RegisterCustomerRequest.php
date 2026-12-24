<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Requests;

use App\Rules\TooLong;
use Illuminate\Validation\Rule;
use Modules\UserAccount\Models\UserAccount;

/**
 * "RegisterRequest" in contracts/openapi.yaml. Other fields, such as "roles",
 * are ignored.
 */
final class RegisterCustomerRequest extends BaseProfileRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'first_name' => ['bail', 'required', 'string', 'max:255'],
            'last_name' => ['bail', 'required', 'string', 'max:255'],
            'email' => ['bail', 'required', 'string', 'email', 'max:255', Rule::unique(UserAccount::class, 'email')],
            // bcrypt ignores what follows 72 bytes, and cannot hash a NUL character.
            'password' => ['bail', 'required', 'string', 'min:8', new TooLong(UserAccount::MAX_PASSWORD_BYTES), 'not_regex:/\x00/'],
            ...$this->getOptionalFieldRules(Rule::unique(UserAccount::class, 'username')),
        ];
    }
}
