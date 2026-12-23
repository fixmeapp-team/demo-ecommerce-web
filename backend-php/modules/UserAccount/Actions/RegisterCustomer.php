<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use App\Services\UniqueFieldGuard;
use Modules\UserAccount\Enums\RoleCode;
use Modules\UserAccount\Models\UserAccount;

/**
 * Creates a customer account. Admins are never created here.
 */
final class RegisterCustomer
{
    public function execute(string $fullName, string $emailAddress, string $plainPassword, ?string $phoneNumber = null): UserAccount
    {
        return UniqueFieldGuard::run('email', fn (): UserAccount => UserAccount::query()->create([
            'name' => $fullName,
            'email' => mb_strtolower($emailAddress),
            'password' => $plainPassword,
            'role' => RoleCode::Customer,
            'phone' => $phoneNumber,
        ]));
    }
}
