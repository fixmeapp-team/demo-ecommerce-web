<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Illuminate\Support\Facades\DB;
use Modules\UserAccount\Enums\SignInStep;
use Modules\UserAccount\Exceptions\InvalidSignInStepException;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\AdminChangeLog;
use Modules\UserAccount\Services\OneTimeCode;

/**
 * Finishes the setup with a first code, which proves that the app has the
 * secret, and completes the session.
 */
final class ConfirmTwoFactorSetup
{
    private const int RECOVERY_CODE_COUNT = 10;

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
            UserAccount::query()->lockForUpdate()->findOrFail($userAccount->id);

            // Only the secret that the code was checked with: somebody may have started the setup again meanwhile.
            // The setup code is used up here and not at the start, so that a closed page does not cost a new one.
            if (! $twoFactorSecret->confirmSecret() || $userAccount->setupCode()->delete() !== 1) {
                throw new InvalidSignInStepException;
            }

            $userAccount->recoveryCodes()->delete();
            $plainCodeItems = array_map(static fn (): string => OneTimeCode::make(), range(1, self::RECOVERY_CODE_COUNT));

            foreach ($plainCodeItems as $plainCode) {
                $userAccount->recoveryCodes()->create(['code_hash' => OneTimeCode::hash($plainCode)]);
            }

            $adminSession->completeSignIn();
            $this->changeLog->recordSignIn('second_step_set_up', $userAccount);

            return $plainCodeItems;
        });
    }
}
