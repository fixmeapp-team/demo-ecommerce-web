<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Modules\UserAccount\Exceptions\PasswordRequiredException;
use Modules\UserAccount\Models\AdminSession;
use Symfony\Component\HttpFoundation\Response;

/**
 * For changes that decide who gets in. Someone who finds an open admin app, or
 * steals its session, cannot make them. Use it after "admin".
 */
final class EnsureRecentPassword
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! AdminSession::requireCurrent($request->user())->hasRecentPassword()) {
            throw new PasswordRequiredException;
        }

        return $next($request);
    }
}
