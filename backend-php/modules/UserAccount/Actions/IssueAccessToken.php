<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Laravel\Sanctum\NewAccessToken;
use Modules\UserAccount\Models\UserAccount;

/**
 * Signs a user in: creates a token that all three backends accept
 * (contracts/database.md, rule 6). It works until it is signed out.
 */
final class IssueAccessToken
{
    public const string TOKEN_NAME = 'web';

    public function execute(UserAccount $userAccount): NewAccessToken
    {
        return $userAccount->createToken(self::TOKEN_NAME);
    }
}
