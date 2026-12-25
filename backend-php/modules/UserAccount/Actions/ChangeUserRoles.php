<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Illuminate\Support\Facades\DB;
use Modules\UserAccount\Enums\RoleCode;
use Modules\UserAccount\Exceptions\InvalidUserStateException;
use Modules\UserAccount\Models\AccountRole;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\AdminAccessLock;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Replaces the roles of a user. It works at once, as roles are read on every request.
 */
final class ChangeUserRoles
{
    public function __construct(
        private readonly AdminAccessLock $accessLock,
        private readonly AdminChangeLog $changeLog,
    ) {}

    /**
     * @param  list<string>  $roleCodeItems  RoleCode values. The same roles again change nothing.
     *
     * @throws InvalidUserStateException
     */
    public function execute(UserAccount $actingAdmin, string $userId, array $roleCodeItems): UserAccount
    {
        return DB::transaction(function () use ($actingAdmin, $userId, $roleCodeItems): UserAccount {
            $this->accessLock->acquire($actingAdmin);
            $userAccount = UserAccount::query()->lockForUpdate()->findOrFail($userId);

            if ($userAccount->is($actingAdmin) && ! in_array(RoleCode::Admin->value, $roleCodeItems, true)) {
                throw new InvalidUserStateException((string) __('problem.user_state.own_admin_role'));
            }

            $oldValueMap = $this->changeLog->readValues($userAccount);
            $changedIdMap = $userAccount->accountRoles()->sync(AccountRole::query()->whereIn('code', $roleCodeItems)->pluck('id'));
            $userAccount->unsetRelation('accountRoles');

            if (! in_array(RoleCode::Admin->value, $roleCodeItems, true)) {
                $userAccount->setupCode()->delete();
            }

            if ($changedIdMap['attached'] !== [] || $changedIdMap['detached'] !== []) {
                $this->changeLog->recordStep('roles_changed', $userAccount, $oldValueMap);
            }

            return $userAccount;
        });
    }
}
