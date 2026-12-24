<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Illuminate\Support\Facades\DB;
use Modules\UserAccount\Enums\SignInStep;
use Modules\UserAccount\Exceptions\InvalidSignInStepException;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Completes a session with a code of the authenticator app.
 */
final class VerifySecondStep
{
    public function __construct(
        private readonly CheckTimeCode $checkTimeCode,
        private readonly AdminChangeLog $changeLog,
    ) {}

    public function execute(UserAccount $userAccount, AdminSession $adminSession, string $typedCode): void
    {
        $twoFactorSecret = $userAccount->twoFactorSecret;

        if ($twoFactorSecret === null || $adminSession->findNextStep($userAccount) !== SignInStep::TwoFactorCode) {
            throw new InvalidSignInStepException;
        }

        $this->checkTimeCode->execute($userAccount, $adminSession, $twoFactorSecret, $typedCode);

        DB::transaction(function () use ($userAccount, $adminSession): void {
            $adminSession->completeSignIn();
            $this->changeLog->recordSignIn('signed_in', $userAccount);
        });
    }
}
