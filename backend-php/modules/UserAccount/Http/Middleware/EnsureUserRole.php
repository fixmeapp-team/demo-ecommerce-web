<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Middleware;

use Closure;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;
use Modules\UserAccount\Enums\RoleCode;
use Modules\UserAccount\Models\UserAccount;
use Symfony\Component\HttpFoundation\Response;

/**
 * The one check for admin-only endpoints. Every module uses it as "role:admin",
 * after "auth:sanctum": 401 without a valid token, 403 without the role.
 */
final class EnsureUserRole
{
    public function handle(Request $request, Closure $next, string $roleName): Response
    {
        $currentUser = $request->user();

        if (! $currentUser instanceof UserAccount) {
            throw new AuthenticationException;
        }

        if (! $currentUser->hasRole(RoleCode::from($roleName))) {
            throw new AuthorizationException;
        }

        return $next($request);
    }
}
