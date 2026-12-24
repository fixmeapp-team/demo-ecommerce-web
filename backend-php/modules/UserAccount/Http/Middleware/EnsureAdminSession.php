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
 * foreign page. A bearer token, also that of an admin, opens nothing here.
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
        $adminSession = AdminSession::findRunning((string) AdminSessionCookie::read($request));
        $currentUser = $adminSession?->tokenable;

        if ($adminSession === null || ! $currentUser instanceof UserAccount || $currentUser->isBlocked()) {
            throw new AuthenticationException;
        }

        $this->adminOrigin->checkOrigin($request);
        $adminSession->extendTime();
        Auth::guard('sanctum')->setUser($currentUser->withAccessToken($adminSession));

        // Read from the database every time: losing the role takes effect at once.
        if (! $currentUser->hasRole(RoleCode::Admin)) {
            throw new AuthorizationException;
        }

        if ($unfinishedText !== 'unfinished' && ! $adminSession->isComplete()) {
            throw new SecondStepRequiredException;
        }

        return $next($request);
    }
}
