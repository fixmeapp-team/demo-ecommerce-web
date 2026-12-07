<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Context;
use Symfony\Component\HttpFoundation\Response;

/**
 * Gives each request a trace id. It is added to every log line of the request
 * (Laravel's Context) and returned as "trace_id" in 500 problem details, so a
 * client's error report leads straight to the logs.
 */
final class AssignTraceId
{
    public const string CONTEXT_KEY = 'trace_id';

    public function handle(Request $request, Closure $next): Response
    {
        Context::add(self::CONTEXT_KEY, self::makeTraceId());

        return $next($request);
    }

    /**
     * 32 hex characters, the W3C Trace Context format.
     */
    public static function makeTraceId(): string
    {
        return bin2hex(random_bytes(16));
    }
}
