<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use App\Exceptions\InvalidFieldException;
use App\Services\FieldError;
use Modules\UserAccount\Exceptions\InvalidCredentialsException;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\AdminChangeLog;
use Modules\UserAccount\Services\SecondStepLimiter;

/**
 * The admin enters the password again, for a change that asks for it.
 */
final class ConfirmPassword
{
    public function __construct(
        private readonly VerifyCredentials $verifyCredentials,
        private readonly SecondStepLimiter $stepLimiter,
        private readonly AdminChangeLog $changeLog,
    ) {}

    public function execute(UserAccount $userAccount, AdminSession $adminSession, string $plainPassword): void
    {
        $this->stepLimiter->countPassword($adminSession);

        try {
            $this->verifyCredentials->execute($userAccount->email, $plainPassword);
        } catch (InvalidCredentialsException) {
            $this->changeLog->recordSignIn('password_refused', $userAccount);

            // Not 401, which would mean that the session has ended.
            throw new InvalidFieldException(new FieldError(
                'password', 'wrong_password', (string) __('problem.field_errors.wrong_password'),
            ));
        }

        $this->stepLimiter->clearPasswords($adminSession);
        $adminSession->forceFill(['password_confirmed_at' => now()])->save();
    }
}
