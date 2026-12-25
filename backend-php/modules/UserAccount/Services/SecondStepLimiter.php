<?php

declare(strict_types=1);

namespace Modules\UserAccount\Services;

use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Support\Facades\RateLimiter;
use Modules\UserAccount\Models\AdminSession;

/**
 * Six digits can be guessed, so an account gets a few attempts only, however
 * often its password is entered in between (see SignInLimitKey). Entering the password again is
 * counted for the session: whoever has a stolen one must not guess it, and
 * somebody who types wrong codes elsewhere must not end the admin's session.
 */
final class SecondStepLimiter
{
    private const int LOCK_SECONDS = 900;

    public function __construct(private readonly SignInLimitKey $limitKey) {}

    /**
     * Counts before the code is checked, so that many requests at once do not
     * get more attempts. One attempt too many ends the session.
     */
    public function countAttempt(AdminSession $adminSession): void
    {
        $this->countFor($adminSession, $this->makeKey($adminSession));
    }

    /**
     * The same for the password of a running session.
     */
    public function countPassword(AdminSession $adminSession): void
    {
        $this->countFor($adminSession, $this->makePasswordKey($adminSession));
    }

    public function clearPasswords(AdminSession $adminSession): void
    {
        RateLimiter::clear($this->makePasswordKey($adminSession));
    }

    private function countFor(AdminSession $adminSession, string $limiterKey): void
    {
        if (RateLimiter::hit($limiterKey, self::LOCK_SECONDS) > (int) config('admin.two_factor.attempt_limit')) {
            $adminSession->delete();

            throw new ThrottleRequestsException(headers: ['Retry-After' => max(1, RateLimiter::availableIn($limiterKey))]);
        }
    }

    public function clearAttempts(AdminSession $adminSession): void
    {
        RateLimiter::clear($this->makeKey($adminSession));
    }

    private function makePasswordKey(AdminSession $adminSession): string
    {
        return "session-password|{$adminSession->id}";
    }

    private function makeKey(AdminSession $adminSession): string
    {
        return "second-step|{$this->limitKey->make($adminSession->tokenable_id)}";
    }
}
