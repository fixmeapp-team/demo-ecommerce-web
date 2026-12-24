<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Illuminate\Support\Facades\Hash;
use Modules\UserAccount\Exceptions\InvalidCredentialsException;
use Modules\UserAccount\Models\UserAccount;

/**
 * Finds the account an email and password belong to.
 */
final class VerifyCredentials
{
    /**
     * A cost 12 hash that no password is known for. Unknown emails are checked
     * against it, so they take as long to refuse as a wrong password and the
     * response time does not tell which emails are registered.
     */
    private const string UNKNOWN_ACCOUNT_HASH = '$2y$12$abcdefghijklmnopqrstuuP1Oy5nVh1C2qE3sWf4gYb6kZt7mXu8a';

    /**
     * @throws InvalidCredentialsException
     */
    public function execute(string $emailAddress, string $plainPassword): UserAccount
    {
        $emailText = mb_strtolower($emailAddress);
        $userAccount = UserAccount::query()->where('email', $emailText)->first();

        // MySQL ignores accents, so "ádmin@" finds "admin@". Each spelling has its
        // own sign-in limit, so only the exact email may try the password.
        if ($userAccount?->email !== $emailText) {
            $userAccount = null;
        }

        // bcrypt would ignore what follows the longest password.
        $isPasswordCorrect = Hash::check($plainPassword, $userAccount->password ?? self::UNKNOWN_ACCOUNT_HASH)
            && strlen($plainPassword) <= UserAccount::MAX_PASSWORD_BYTES;

        if ($userAccount === null || ! $isPasswordCorrect) {
            throw new InvalidCredentialsException;
        }

        return $userAccount;
    }
}
