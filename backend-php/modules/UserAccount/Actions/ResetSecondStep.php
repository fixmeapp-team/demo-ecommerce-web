<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Illuminate\Support\Facades\DB;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\AdminChangeLog;
use Modules\UserAccount\Services\SetupCodeIssuer;

/**
 * For an admin who lost the authenticator app and the recovery codes: the
 * next sign-in starts the setup again with a new setup code, and running
 * sessions end.
 */
final class ResetSecondStep
{
    public function __construct(
        private readonly SetupCodeIssuer $codeIssuer,
        private readonly AdminChangeLog $changeLog,
    ) {}

    /**
     * @return string The setup code, which is not shown again.
     */
    public function execute(UserAccount $userAccount): string
    {
        return DB::transaction(function () use ($userAccount): string {
            UserAccount::query()->lockForUpdate()->findOrFail($userAccount->id);
            $userAccount->twoFactorSecret()->delete();
            $userAccount->recoveryCodes()->delete();
            $userAccount->tokens()->where('name', AdminSession::TOKEN_NAME)->delete();
            $this->changeLog->recordSignIn('second_step_reset', $userAccount, isDoneByAdmin: false);

            return $this->codeIssuer->issue($userAccount)[0];
        });
    }
}
