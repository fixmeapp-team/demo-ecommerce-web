<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Modules\UserAccount\Enums\RoleCode;
use Modules\UserAccount\Exceptions\InvalidUserStateException;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\AdminAccessLock;
use Modules\UserAccount\Services\AdminChangeLog;
use Modules\UserAccount\Services\SetupCodeIssuer;

/**
 * Makes the code that an admin without an authenticator app needs for the first sign-in.
 */
final class CreateSetupCode
{
    public function __construct(
        private readonly AdminAccessLock $accessLock,
        private readonly SetupCodeIssuer $codeIssuer,
        private readonly AdminChangeLog $changeLog,
    ) {}

    /**
     * @return array{string, Carbon} The code, which is not shown again, and when it ends.
     *
     * @throws InvalidUserStateException
     */
    public function execute(UserAccount $actingAdmin, string $userId): array
    {
        return DB::transaction(function () use ($actingAdmin, $userId): array {
            $this->accessLock->acquire($actingAdmin);
            $userAccount = UserAccount::query()->lockForUpdate()->findOrFail($userId);

            if (! $userAccount->hasRole(RoleCode::Admin)) {
                throw new InvalidUserStateException((string) __('problem.user_state.not_admin'));
            }

            // Otherwise an admin could take over the account of another one.
            if ($userAccount->hasSecondStep()) {
                throw new InvalidUserStateException((string) __('problem.user_state.has_second_step'));
            }

            $this->changeLog->recordStep('setup_code_created', $userAccount, $this->changeLog->readValues($userAccount));

            return $this->codeIssuer->issue($userAccount);
        });
    }
}
