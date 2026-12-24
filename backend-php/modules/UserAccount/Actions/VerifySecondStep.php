<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Modules\UserAccount\Enums\SignInStep;
use Modules\UserAccount\Exceptions\InvalidSignInStepException;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;

/**
 * Completes a session with a code of the authenticator app.
 */
final class VerifySecondStep
{
    public function __construct(private readonly CheckTimeCode $checkTimeCode) {}

    public function execute(UserAccount $userAccount, AdminSession $adminSession, string $typedCode): void
    {
        $twoFactorSecret = $userAccount->twoFactorSecret;

        if ($twoFactorSecret === null || $adminSession->findNextStep($userAccount) !== SignInStep::TwoFactorCode) {
            throw new InvalidSignInStepException;
        }

        $this->checkTimeCode->execute($adminSession, $twoFactorSecret, $typedCode);
        $adminSession->completeSignIn();
    }
}
