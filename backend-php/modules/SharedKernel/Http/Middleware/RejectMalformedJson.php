<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/**
 * Laravel silently treats a body that is not valid JSON as empty, which then
 * shows up as confusing "field is required" errors. The contract answers
 * malformed JSON with 400 bad_request instead.
 */
final class RejectMalformedJson
{
    public function handle(Request $request, Closure $next): Response
    {
        $bodyText = $request->getContent();

        if ($request->isJson() && trim($bodyText) !== '' && ! json_validate($bodyText)) {
            throw new BadRequestHttpException(__('problem.malformed_json'));
        }

        return $next($request);
    }
}
