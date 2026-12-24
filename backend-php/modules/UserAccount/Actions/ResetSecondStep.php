<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Illuminate\Support\Facades\DB;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;

/**
 * For an admin who lost the authenticator app and the recovery codes: the
 * next sign-in starts the setup again, and running sessions end.
 */
final class ResetSecondStep
{
    public function execute(UserAccount $userAccount): void
    {
        DB::transaction(function () use ($userAccount): void {
            $userAccount->twoFactorSecret()->delete();
            $userAccount->recoveryCodes()->delete();
            $userAccount->tokens()->where('name', AdminSession::TOKEN_NAME)->delete();
        });
    }
}
