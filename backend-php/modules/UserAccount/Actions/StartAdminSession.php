<?php

declare(strict_types=1);

namespace Modules\UserAccount\Actions;

use Modules\UserAccount\Enums\RoleCode;
use Modules\UserAccount\Exceptions\AccountBlockedException;
use Modules\UserAccount\Exceptions\InvalidCredentialsException;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Starts signing an admin in to the admin area. The session opens nothing
 * until the second step completes it.
 */
final class StartAdminSession
{
    public function __construct(
        private readonly VerifyCredentials $verifyCredentials,
        private readonly AdminChangeLog $changeLog,
    ) {}

    /**
     * @return array{UserAccount, string} The admin, with the new session as the current token, and
     *                                    the session's secret, which only the cookie may carry.
     *
     * @throws InvalidCredentialsException Also for customers, so that nobody learns who is an admin.
     * @throws AccountBlockedException
     */
    public function execute(string $loginText, string $plainPassword): array
    {
        try {
            $userAccount = $this->verifyCredentials->execute($loginText, $plainPassword);
        } catch (AccountBlockedException|InvalidCredentialsException $thrownError) {
            // After the answer, so that its time does not tell who is an admin.
            defer(fn () => $this->recordFailure($loginText))->always();

            throw $thrownError;
        }

        if (! $userAccount->hasRole(RoleCode::Admin)) {
            throw new InvalidCredentialsException;
        }

        $userAccount->tokens()->where('name', AdminSession::TOKEN_NAME)->where('expires_at', '<=', now())->delete();

        $plainSecret = $userAccount->generateTokenString();
        $adminSession = new AdminSession;
        $adminSession->tokenable()->associate($userAccount);
        $adminSession->forceFill([
            'name' => AdminSession::TOKEN_NAME,
            'token' => hash('sha256', $plainSecret),
            'abilities' => [AdminSession::UNFINISHED_ABILITY],
            'created_at' => now(),
            'password_confirmed_at' => now(),
        ])->extendTime();

        return [$userAccount->withAccessToken($adminSession), "{$adminSession->id}|{$plainSecret}"];
    }

    private function recordFailure(string $loginText): void
    {
        $userAccount = UserAccount::findByLogin($loginText);

        if ($userAccount?->hasRole(RoleCode::Admin) === true) {
            $this->changeLog->recordSignIn('sign_in_failed', $userAccount);
        }
    }
}
