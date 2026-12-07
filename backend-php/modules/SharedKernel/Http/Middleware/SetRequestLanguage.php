<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Modules\SharedKernel\Enums\LanguageCode;
use Symfony\Component\HttpFoundation\Response;

/**
 * Sets the app locale from Accept-Language: "vi" or "en", falling back to
 * "vi". Server-made text (error titles, validation messages) then comes back
 * in that language, and the response says which one in Content-Language.
 */
final class SetRequestLanguage
{
    public function handle(Request $request, Closure $next): Response
    {
        $requestLanguage = LanguageCode::findFromAcceptLanguage($request->header('Accept-Language'));
        App::setLocale($requestLanguage->value);

        $response = $next($request);
        $response->headers->set('Content-Language', $requestLanguage->value);

        return $response;
    }
}
