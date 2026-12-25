<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Middleware;

use Closure;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Modules\UserAccount\Enums\RoleCode;
use Modules\UserAccount\Exceptions\SecondStepRequiredException;
use Modules\UserAccount\Http\AdminSessionCookie;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;
use Symfony\Component\HttpFoundation\Response;

/**
 * The one check for the admin area. Every module uses it as "admin": 401
 * without a session, 403 without the role, without the second step or from a
 * foreign page.
 *
 * Until the admin app uses the session (#72), the shop's bearer token of an
 * admin still works when no cookie is sent.
 */
final class EnsureAdminSession
{
    public function __construct(private readonly EnsureAdminOrigin $adminOrigin) {}

    /**
     * @param  string|null  $unfinishedText  "unfinished" also lets in an admin whose second step is missing.
     */
    public function handle(Request $request, Closure $next, ?string $unfinishedText = null): Response
    {
        Auth::shouldUse('sanctum');
        $currentUser = $request->cookies->has(AdminSessionCookie::COOKIE_NAME)
            ? $this->findSessionUser($request)
            : $request->user();

        if (! $currentUser instanceof UserAccount) {
            throw new AuthenticationException;
        }

        // Read from the database every time: losing the role takes effect at once.
        if (! $currentUser->hasRole(RoleCode::Admin)) {
            throw new AuthorizationException;
        }

        $currentToken = $currentUser->currentAccessToken();

        if ($unfinishedText !== 'unfinished' && $currentToken instanceof AdminSession && ! $currentToken->isComplete()) {
            throw new SecondStepRequiredException;
        }

        return $next($request);
    }

    private function findSessionUser(Request $request): ?UserAccount
    {
        $adminSession = AdminSession::findRunning((string) AdminSessionCookie::read($request));
        $sessionUser = $adminSession?->tokenable;

        if ($adminSession === null || ! $sessionUser instanceof UserAccount) {
            return null;
        }

        $this->adminOrigin->checkOrigin($request);
        $adminSession->extendTime();
        Auth::guard('sanctum')->setUser($sessionUser->withAccessToken($adminSession));

        return $sessionUser;
    }
}
