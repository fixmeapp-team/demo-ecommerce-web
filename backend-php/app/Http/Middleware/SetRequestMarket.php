<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Services\CurrentMarket;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * "market" in the routes: for answers that depend on the market. They say which
 * one it is, and caches keep one answer per market.
 */
final class SetRequestMarket
{
    /** For what runs later in the same request and depends on the market. */
    public const string ATTRIBUTE_NAME = 'market_code';

    public function __construct(private readonly CurrentMarket $currentMarket) {}

    public function handle(Request $request, Closure $next): Response
    {
        $requestMarket = $this->currentMarket->choose($request->header(CurrentMarket::HEADER_NAME));
        $request->attributes->set(self::ATTRIBUTE_NAME, $requestMarket->code);

        $response = $next($request);
        $response->headers->set('Content-Market', $requestMarket->code);
        $response->setVary(CurrentMarket::HEADER_NAME, false);

        return $response;
    }
}
