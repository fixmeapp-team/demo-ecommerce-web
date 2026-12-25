<?php

declare(strict_types=1);

namespace Modules\UserAccount\Services;

use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Support\Facades\RateLimiter;
use Modules\UserAccount\Models\AdminSession;

/**
 * Six digits can be guessed, so an account gets a few attempts only, however
 * often its password is entered in between. Entering the password again counts
 * too: whoever has a stolen session must not guess it.
 */
final class SecondStepLimiter
{
    private const int LOCK_SECONDS = 900;

    /**
     * Counts before the code is checked, so that many requests at once do not
     * get more attempts. One attempt too many ends the session.
     */
    public function countAttempt(AdminSession $adminSession): void
    {
        $limiterKey = $this->makeKey($adminSession);

        if (RateLimiter::hit($limiterKey, self::LOCK_SECONDS) > (int) config('admin.two_factor.attempt_limit')) {
            $adminSession->delete();

            throw new ThrottleRequestsException(headers: ['Retry-After' => max(1, RateLimiter::availableIn($limiterKey))]);
        }
    }

    public function clearAttempts(AdminSession $adminSession): void
    {
        RateLimiter::clear($this->makeKey($adminSession));
    }

    private function makeKey(AdminSession $adminSession): string
    {
        return "second-step|{$adminSession->tokenable_id}";
    }
}
