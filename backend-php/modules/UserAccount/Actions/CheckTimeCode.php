<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use App\Exceptions\InvalidFieldException;
use App\Services\FieldError;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\TwoFactorSecret;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\AdminChangeLog;
use Modules\UserAccount\Services\SecondStepLimiter;
use Modules\UserAccount\Services\SecretCipher;
use Modules\UserAccount\Services\TimeCodeCalculator;

/**
 * Accepts a code of the authenticator app once.
 */
final class CheckTimeCode
{
    public function __construct(
        private readonly SecretCipher $secretCipher,
        private readonly TimeCodeCalculator $codeCalculator,
        private readonly SecondStepLimiter $stepLimiter,
        private readonly AdminChangeLog $changeLog,
    ) {}

    public function execute(UserAccount $userAccount, AdminSession $adminSession, TwoFactorSecret $twoFactorSecret, string $typedCode): void
    {
        $this->stepLimiter->countAttempt($adminSession);

        $rawSecret = $this->secretCipher->decrypt($twoFactorSecret->encrypted_secret, $twoFactorSecret->user_id);
        $timeStep = $this->codeCalculator->findTimeStep($rawSecret, $typedCode);

        if ($timeStep === null || ! $twoFactorSecret->claimTimeStep($timeStep)) {
            $this->changeLog->recordSignIn('sign_in_failed', $userAccount);

            throw new InvalidFieldException(new FieldError('code', 'invalid_code', (string) __('problem.field_errors.invalid_code')));
        }

        $this->stepLimiter->clearAttempts($adminSession);
    }
}
