<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Enums\LanguageCode;
use App\Services\CurrentMarket;
use Closure;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpFoundation\Response;

/**
 * Sets the app locale from Accept-Language: "vi" or "en", or else the language
 * of the market that the request names, or else the default language of the
 * shop. Server-made text (error titles, validation messages) then comes back
 * in that language, and the response says which one in Content-Language.
 */
final class SetRequestLanguage
{
    public function handle(Request $request, Closure $next): Response
    {
        $requestLanguage = LanguageCode::findFromAcceptLanguage($request->header('Accept-Language'))
            ?? $this->findMarketLanguage($request)
            ?? LanguageCode::getDefault();
        App::setLocale($requestLanguage->value);

        $response = $next($request);
        $response->headers->set('Content-Language', $requestLanguage->value);

        return $response;
    }

    private function findMarketLanguage(Request $request): ?LanguageCode
    {
        $marketCode = $request->header(CurrentMarket::HEADER_NAME);

        try {
            return $marketCode === null ? null : app(CurrentMarket::class)->find($marketCode)?->getLanguage();
        } catch (QueryException) {
            // The answer that says so needs a language as well.
            return null;
        }
    }
}
