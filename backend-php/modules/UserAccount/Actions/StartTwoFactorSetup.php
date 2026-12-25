<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Modules\UserAccount\Enums\SignInStep;
use Modules\UserAccount\Exceptions\InvalidSignInStepException;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\Base32Text;
use Modules\UserAccount\Services\SecretCipher;

/**
 * Makes the secret for the authenticator app. Starting again replaces it, until a code confirms it.
 */
final class StartTwoFactorSetup
{
    /** 160 bits, as RFC 4226 recommends. */
    private const int SECRET_LENGTH = 20;

    public function __construct(private readonly SecretCipher $secretCipher) {}

    /**
     * @return string The secret in base32.
     */
    public function execute(UserAccount $userAccount, AdminSession $adminSession): string
    {
        if ($adminSession->findNextStep($userAccount) !== SignInStep::TwoFactorSetup) {
            throw new InvalidSignInStepException;
        }

        $rawSecret = random_bytes(self::SECRET_LENGTH);
        $userAccount->twoFactorSecret()->updateOrCreate([], [
            'encrypted_secret' => $this->secretCipher->encrypt($rawSecret, $userAccount->id),
            'last_used_step' => null,
        ]);

        return Base32Text::encode($rawSecret);
    }
}
