<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use App\Exceptions\InvalidFieldException;
use App\Services\FieldError;
use Illuminate\Support\Facades\DB;
use Modules\UserAccount\Enums\SignInStep;
use Modules\UserAccount\Exceptions\InvalidSignInStepException;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\RecoveryCode;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\AdminChangeLog;
use Modules\UserAccount\Services\SecondStepLimiter;

/**
 * Completes a session with a recovery code, for admins without their authenticator app.
 */
final class UseRecoveryCode
{
    public function __construct(
        private readonly SecondStepLimiter $stepLimiter,
        private readonly AdminChangeLog $changeLog,
    ) {}

    public function execute(UserAccount $userAccount, AdminSession $adminSession, string $plainCode): void
    {
        if ($adminSession->findNextStep($userAccount) !== SignInStep::TwoFactorCode) {
            throw new InvalidSignInStepException;
        }

        $this->stepLimiter->countAttempt($adminSession);

        // One statement, so that a code sent twice at the same time works once.
        $usedCodeCount = $userAccount->recoveryCodes()
            ->where('code_hash', RecoveryCode::hashCode($plainCode))
            ->whereNull('used_at')
            ->update(['used_at' => now()]);

        if ($usedCodeCount !== 1) {
            $this->changeLog->recordSignIn('sign_in_failed', $userAccount);

            throw new InvalidFieldException(new FieldError(
                'recovery_code', 'invalid_code', (string) __('problem.field_errors.invalid_recovery_code'),
            ));
        }

        $this->stepLimiter->clearAttempts($adminSession);

        DB::transaction(function () use ($userAccount, $adminSession): void {
            $adminSession->completeSignIn();
            $this->changeLog->recordSignIn('recovery_code_used', $userAccount);
        });
    }
}
