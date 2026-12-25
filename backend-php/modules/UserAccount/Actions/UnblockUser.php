<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Illuminate\Support\Facades\DB;
use Modules\UserAccount\Exceptions\InvalidUserStateException;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\AdminAccessLock;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Lets a blocked user sign in again.
 */
final class UnblockUser
{
    public function __construct(
        private readonly AdminAccessLock $accessLock,
        private readonly AdminChangeLog $changeLog,
    ) {}

    /**
     * @throws InvalidUserStateException
     */
    public function execute(UserAccount $actingAdmin, string $userId): UserAccount
    {
        return DB::transaction(function () use ($actingAdmin, $userId): UserAccount {
            $this->accessLock->acquire($actingAdmin);
            $userAccount = UserAccount::query()->lockForUpdate()->findOrFail($userId);

            if (! $userAccount->isBlocked()) {
                throw new InvalidUserStateException((string) __('problem.user_state.not_blocked'));
            }

            $oldValueMap = $this->changeLog->readValues($userAccount);
            $userAccount->forceFill(['blocked_at' => null, 'blocked_reason' => null])->save();
            $this->changeLog->recordStep('unblocked', $userAccount, $oldValueMap);

            return $userAccount;
        });
    }
}
