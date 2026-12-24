<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Illuminate\Support\Facades\Hash;
use Modules\UserAccount\Exceptions\AccountBlockedException;
use Modules\UserAccount\Exceptions\InvalidCredentialsException;
use Modules\UserAccount\Models\UserAccount;

/**
 * Finds the account a username or email and a password belong to.
 */
final class VerifyCredentials
{
    /**
     * A cost 12 hash that no password is known for. Unknown logins are checked
     * against it, so they take as long to refuse as a wrong password and the
     * response time does not tell which accounts exist.
     */
    private const string UNKNOWN_ACCOUNT_HASH = '$2y$12$abcdefghijklmnopqrstuuP1Oy5nVh1C2qE3sWf4gYb6kZt7mXu8a';

    /**
     * @throws InvalidCredentialsException
     * @throws AccountBlockedException Only with the right password, so that nobody else learns it.
     */
    public function execute(string $loginText, string $plainPassword): UserAccount
    {
        $userAccount = UserAccount::findByLogin($loginText);

        // bcrypt would ignore what follows the longest password.
        $isPasswordCorrect = Hash::check($plainPassword, $userAccount->password ?? self::UNKNOWN_ACCOUNT_HASH)
            && strlen($plainPassword) <= UserAccount::MAX_PASSWORD_BYTES;

        if ($userAccount === null || ! $isPasswordCorrect) {
            throw new InvalidCredentialsException;
        }

        if ($userAccount->isBlocked()) {
            throw new AccountBlockedException((string) __('problem.account_blocked'));
        }

        return $userAccount;
    }
}
