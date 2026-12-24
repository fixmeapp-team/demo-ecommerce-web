<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Illuminate\Support\Facades\DB;
use Modules\UserAccount\Exceptions\InvalidUserStateException;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\AdminAccessLock;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Signs a user out everywhere and keeps them out. Their orders go on.
 */
final class BlockUser
{
    public function __construct(
        private readonly AdminAccessLock $accessLock,
        private readonly AdminChangeLog $changeLog,
    ) {}

    /**
     * @param  string  $blockedReason  For admins only: the user does not see it.
     *
     * @throws InvalidUserStateException
     */
    public function execute(UserAccount $actingAdmin, string $userId, string $blockedReason): UserAccount
    {
        return DB::transaction(function () use ($actingAdmin, $userId, $blockedReason): UserAccount {
            $this->accessLock->acquire($actingAdmin);
            $userAccount = UserAccount::query()->lockForUpdate()->findOrFail($userId);

            if ($userAccount->is($actingAdmin)) {
                throw new InvalidUserStateException((string) __('problem.user_state.own_account'));
            }

            if ($userAccount->isBlocked()) {
                throw new InvalidUserStateException((string) __('problem.user_state.already_blocked'));
            }

            $oldValueMap = $this->changeLog->readValues($userAccount);
            $userAccount->forceFill(['blocked_at' => now(), 'blocked_reason' => $blockedReason])->save();
            $userAccount->tokens()->delete();
            $this->changeLog->recordStep('blocked', $userAccount, $oldValueMap);

            return $userAccount;
        });
    }
}
