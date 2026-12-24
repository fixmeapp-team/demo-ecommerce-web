<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Modules\UserAccount\Enums\SignInStep;
use Modules\UserAccount\Exceptions\InvalidSignInStepException;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\RecoveryCode;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\AdminChangeLog;
use Modules\UserAccount\Services\Base32Text;

/**
 * Finishes the setup with a first code, which proves that the app has the
 * secret, and completes the session.
 */
final class ConfirmTwoFactorSetup
{
    private const int RECOVERY_CODE_COUNT = 10;

    /** 80 bits: too many to guess, even for someone who has read the hashes. */
    private const int RECOVERY_CODE_LENGTH = 10;

    public function __construct(
        private readonly CheckTimeCode $checkTimeCode,
        private readonly AdminChangeLog $changeLog,
    ) {}

    /**
     * @return list<string> The recovery codes, which are not shown again.
     */
    public function execute(UserAccount $userAccount, AdminSession $adminSession, string $typedCode): array
    {
        $twoFactorSecret = $userAccount->twoFactorSecret;

        if ($twoFactorSecret === null || $adminSession->findNextStep($userAccount) !== SignInStep::TwoFactorSetup) {
            throw new InvalidSignInStepException;
        }

        $this->checkTimeCode->execute($userAccount, $adminSession, $twoFactorSecret, $typedCode);

        return DB::transaction(function () use ($userAccount, $adminSession, $twoFactorSecret): array {
            // Only the secret that the code was checked with: somebody may have started the setup again meanwhile.
            if (! $twoFactorSecret->confirmSecret()) {
                throw new InvalidSignInStepException;
            }

            $userAccount->recoveryCodes()->delete();
            $plainCodeItems = array_map($this->makePlainCode(...), range(1, self::RECOVERY_CODE_COUNT));

            foreach ($plainCodeItems as $plainCode) {
                $userAccount->recoveryCodes()->create(['code_hash' => RecoveryCode::hashCode($plainCode)]);
            }

            $adminSession->completeSignIn();
            $this->changeLog->recordSignIn('second_step_set_up', $userAccount);

            return $plainCodeItems;
        });
    }

    private function makePlainCode(): string
    {
        return implode('-', str_split(Str::lower(Base32Text::encode(random_bytes(self::RECOVERY_CODE_LENGTH))), 4));
    }
}
