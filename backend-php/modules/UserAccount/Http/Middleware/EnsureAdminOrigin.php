<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Middleware;

use Closure;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Browsers send cookies along with requests that other pages make. A request
 * that changes something must therefore come from a page of the admin app, or
 * name one as its Origin.
 */
final class EnsureAdminOrigin
{
    public function handle(Request $request, Closure $next): Response
    {
        $this->checkOrigin($request);

        return $next($request);
    }

    public function checkOrigin(Request $request): void
    {
        if ($request->isMethodSafe()) {
            return;
        }

        if (! in_array($request->headers->get('Origin'), (array) config('admin.web_origins'), true)) {
            throw new AuthorizationException;
        }
    }
}
