<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use App\Exceptions\InvalidFieldException;
use App\Services\FieldError;
use Illuminate\Support\Facades\DB;
use Modules\UserAccount\Enums\SignInStep;
use Modules\UserAccount\Exceptions\InvalidSignInStepException;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\AdminChangeLog;
use Modules\UserAccount\Services\Base32Text;
use Modules\UserAccount\Services\SecondStepLimiter;
use Modules\UserAccount\Services\SecretCipher;

/**
 * Makes the secret for the authenticator app. Starting again replaces it, until a code confirms it.
 *
 * It takes the setup code that another admin has passed on: whoever only knows the password of a new
 * admin could otherwise be faster with an app of their own.
 */
final class StartTwoFactorSetup
{
    /** 160 bits, as RFC 4226 recommends. */
    private const int SECRET_LENGTH = 20;

    public function __construct(
        private readonly SecretCipher $secretCipher,
        private readonly SecondStepLimiter $stepLimiter,
        private readonly AdminChangeLog $changeLog,
    ) {}

    /**
     * @return string The secret in base32.
     */
    public function execute(UserAccount $userAccount, AdminSession $adminSession, string $setupCode): string
    {
        if ($adminSession->findNextStep($userAccount) !== SignInStep::TwoFactorSetup) {
            throw new InvalidSignInStepException;
        }

        $this->stepLimiter->countAttempt($adminSession);
        $rawSecret = random_bytes(self::SECRET_LENGTH);

        $isStarted = DB::transaction(function () use ($userAccount, $setupCode, $rawSecret): bool {
            $lockedAccount = UserAccount::query()->lockForUpdate()->findOrFail($userAccount->id);

            // A setup that finishes at this moment must keep the secret that its code belongs to.
            if ($lockedAccount->hasSecondStep()) {
                throw new InvalidSignInStepException;
            }

            if ($lockedAccount->setupCode?->accepts($setupCode) !== true) {
                return false;
            }

            $userAccount->twoFactorSecret()->updateOrCreate([], [
                'encrypted_secret' => $this->secretCipher->encrypt($rawSecret, $userAccount->id),
                'last_used_step' => null,
            ]);

            return true;
        });

        if (! $isStarted) {
            $this->changeLog->recordSignIn('sign_in_failed', $userAccount);

            throw new InvalidFieldException(new FieldError(
                'setup_code', 'invalid_code', (string) __('problem.field_errors.invalid_setup_code'),
            ));
        }

        $this->stepLimiter->clearAttempts($adminSession);

        return Base32Text::encode($rawSecret);
    }
}
