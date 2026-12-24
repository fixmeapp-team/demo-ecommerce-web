<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use App\Services\UniqueFieldGuard;
use Illuminate\Support\Facades\DB;
use Modules\UserAccount\Enums\RoleCode;
use Modules\UserAccount\Models\UserAccount;

/**
 * Creates a customer account. Admins are never created here.
 */
final class RegisterCustomer
{
    /**
     * @param  array<string, mixed>  $attributeMap  Validated fields of RegisterCustomerRequest.
     */
    public function execute(array $attributeMap): UserAccount
    {
        return UniqueFieldGuard::run(['email', 'username'], fn (): UserAccount => DB::transaction(function () use ($attributeMap): UserAccount {
            $userAccount = UserAccount::query()->create($attributeMap);
            $userAccount->assignRole(RoleCode::Customer);

            return $userAccount;
        }));
    }
}
