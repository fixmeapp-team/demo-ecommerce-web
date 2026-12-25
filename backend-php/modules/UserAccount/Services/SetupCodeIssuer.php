<?php

declare(strict_types=1);

namespace Modules\UserAccount\Services;

use Illuminate\Support\Carbon;
use Modules\UserAccount\Models\UserAccount;

/**
 * Makes the setup code of an admin. Call it in a transaction that has locked the user's row.
 */
final class SetupCodeIssuer
{
    private const int LIFETIME_HOURS = 24;

    /**
     * The new code replaces the old one, and ends a setup that somebody has started with it.
     *
     * @return array{string, Carbon} The code, which is not shown again, and when it ends.
     */
    public function issue(UserAccount $userAccount): array
    {
        $plainCode = OneTimeCode::make();
        $expiryTime = now()->addHours(self::LIFETIME_HOURS)->startOfSecond();

        $userAccount->twoFactorSecret()->whereNull('confirmed_at')->delete();
        $userAccount->setupCode()->updateOrCreate([], ['code_hash' => OneTimeCode::hash($plainCode), 'expires_at' => $expiryTime]);

        return [$plainCode, $expiryTime];
    }
}
