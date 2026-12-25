<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Illuminate\Support\Facades\RateLimiter;
use Modules\UserAccount\Enums\RoleCode;
use Modules\UserAccount\Exceptions\AccountBlockedException;
use Modules\UserAccount\Exceptions\InvalidCredentialsException;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\SignInLimitKey;

/**
 * Checks a sign-in to the shop. The password of an admin is also half of the way
 * into the admin area, so it cannot be guessed here from many addresses either.
 */
final class LogInShopUser
{
    private const int LOCK_SECONDS = 900;

    public function __construct(
        private readonly VerifyCredentials $verifyCredentials,
        private readonly SignInLimitKey $limitKey,
    ) {}

    /**
     * After too many failures even the right password of an admin is refused, with the
     * same answer as a wrong one: another answer would tell who is an admin. Customers
     * are not limited like this, or anybody could keep them from signing in.
     *
     * @throws InvalidCredentialsException
     * @throws AccountBlockedException
     */
    public function execute(string $loginText, string $plainPassword): UserAccount
    {
        $foundAccount = UserAccount::findByLogin($loginText);
        $limiterKey = 'shop-login|'.$this->limitKey->make($foundAccount->id ?? hash('sha256', mb_strtolower($loginText)));

        // Counted for everybody, and before the check, so that neither the time nor many requests at once help.
        $attemptCount = RateLimiter::hit($limiterKey, self::LOCK_SECONDS);
        $isRefused = $foundAccount?->hasRole(RoleCode::Admin) === true && $attemptCount > (int) config('admin.login_failure_limit');

        try {
            $userAccount = $this->verifyCredentials->execute($loginText, $plainPassword);
        } catch (AccountBlockedException $blockedException) {
            throw $isRefused ? new InvalidCredentialsException : $blockedException;
        }

        if ($isRefused) {
            throw new InvalidCredentialsException;
        }

        RateLimiter::decrement($limiterKey, self::LOCK_SECONDS);

        return $userAccount;
    }
}
