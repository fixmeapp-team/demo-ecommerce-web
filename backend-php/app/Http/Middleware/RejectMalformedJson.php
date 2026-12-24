<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/**
 * Laravel silently treats a body that is not valid JSON as empty, which then
 * shows up as confusing "field is required" errors. The contract answers
 * malformed JSON with 400 bad_request instead. So is a body that is not an
 * object, such as [1, 2], whose fields would be ignored. An empty list passes:
 * it is what PHP clients send for "no fields". Forms and other body types are
 * refused too: the API only takes JSON, whose text is always valid UTF-8.
 */
final class RejectMalformedJson
{
    public function handle(Request $request, Closure $next): Response
    {
        $bodyText = trim($request->getContent());

        if (! $request->isJson()) {
            // PHP leaves the text of a multipart body empty, so look at its fields too.
            if ($bodyText !== '' || $request->request->count() > 0 || $request->files->count() > 0) {
                throw new BadRequestHttpException(__('problem.json_expected'));
            }
        } elseif ($bodyText !== '') {
            if (! json_validate($bodyText)) {
                throw new BadRequestHttpException(__('problem.malformed_json'));
            }

            if (! str_starts_with($bodyText, '{') && preg_match('/^\[\s*\]$/', $bodyText) !== 1) {
                throw new BadRequestHttpException(__('problem.json_not_object'));
            }
        }

        return $next($request);
    }
}
