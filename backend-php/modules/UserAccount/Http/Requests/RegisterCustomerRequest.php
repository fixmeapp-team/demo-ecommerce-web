<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Requests;

use App\Http\Requests\BaseRequest;
use App\Rules\InvalidPhone;
use App\Rules\TooLong;
use Illuminate\Validation\Rule;
use Modules\UserAccount\Models\UserAccount;

/**
 * "RegisterRequest" in contracts/openapi.yaml. Other fields, such as "role",
 * are ignored.
 */
final class RegisterCustomerRequest extends BaseRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'name' => ['bail', 'required', 'string', 'max:100'],
            'email' => ['bail', 'required', 'string', 'email', 'max:255', Rule::unique(UserAccount::class, 'email')],
            // bcrypt ignores what follows 72 bytes, and cannot hash a NUL character.
            'password' => ['bail', 'required', 'string', 'min:8', new TooLong(UserAccount::MAX_PASSWORD_BYTES), 'not_regex:/\x00/'],
            'phone' => ['bail', 'nullable', 'string', new InvalidPhone],
        ];
    }

    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();

        $emailInput = $this->input('email');

        if (is_string($emailInput)) {
            $this->merge(['email' => mb_strtolower($emailInput)]);
        }
    }
}
