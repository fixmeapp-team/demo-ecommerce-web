<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use App\Services\UniqueFieldGuard;
use Modules\UserAccount\Models\UserAccount;

/**
 * Changes the signed-in user's own account.
 */
final class UpdateProfile
{
    /**
     * @param  array<string, mixed>  $attributeMap  Validated fields; those left out do not change.
     */
    public function execute(UserAccount $userAccount, array $attributeMap): UserAccount
    {
        return UniqueFieldGuard::run(['username'], function () use ($userAccount, $attributeMap): UserAccount {
            $userAccount->update($attributeMap);

            return $userAccount;
        });
    }
}
