<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Services\NetworkList;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * Everything below /v1/admin answers other networks like a path that does not
 * exist. Runs after TrustProxies, which decides what the caller's address is,
 * and before anything that could tell an admin path from an unknown one.
 */
final class LimitAdminNetwork
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->is('v1/admin', 'v1/admin/*')) {
            $allowedNetworks = NetworkList::parse('ADMIN_ALLOWED_NETWORKS', config('admin.allowed_networks'));

            if (! $allowedNetworks->isEmpty() && ! $allowedNetworks->hasAddress($request->ip())) {
                throw new NotFoundHttpException;
            }
        }

        return $next($request);
    }
}
