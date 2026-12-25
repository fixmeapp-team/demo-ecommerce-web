<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * CORS for the admin area: only pages of the admin app may send the session
 * cookie, and only to /v1/admin. Everything else keeps the rules of
 * config/cors.php, without cookies. Runs before Laravel's HandleCors.
 */
final class AllowAdminCookie
{
    public function handle(Request $request, Closure $next): Response
    {
        $adminOriginItems = (array) config('admin.web_origins');
        $isAdminPage = $request->is('v1/admin', 'v1/admin/*')
            && in_array($request->headers->get('Origin'), $adminOriginItems, true);

        config(['cors.supports_credentials' => $isAdminPage]);

        return $next($request);
    }
}
