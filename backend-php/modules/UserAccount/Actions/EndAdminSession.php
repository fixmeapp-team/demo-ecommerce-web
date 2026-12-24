<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Illuminate\Support\Facades\DB;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Signs an admin out of this session. Other sessions keep running.
 */
final class EndAdminSession
{
    public function __construct(private readonly AdminChangeLog $changeLog) {}

    public function execute(UserAccount $userAccount, AdminSession $adminSession): void
    {
        DB::transaction(function () use ($userAccount, $adminSession): void {
            $adminSession->delete();

            if ($adminSession->isComplete()) {
                $this->changeLog->recordSignIn('signed_out', $userAccount);
            }
        });
    }
}
