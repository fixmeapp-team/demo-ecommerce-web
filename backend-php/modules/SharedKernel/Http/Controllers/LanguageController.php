<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Modules\SharedKernel\Enums\LanguageCode;
use Modules\SharedKernel\Http\Resources\LanguageResource;

/**
 * GET /v1/languages: the languages Accept-Language and multi-language text
 * support. Always one page, with the default language first.
 */
final class LanguageController extends BaseController
{
    public function listLanguages(Request $request): JsonResponse
    {
        $languageItems = LanguageCode::cases();
        usort(
            $languageItems,
            fn (LanguageCode $leftLanguage, LanguageCode $rightLanguage): int => $rightLanguage->isDefault() <=> $leftLanguage->isDefault(),
        );

        return new JsonResponse([
            'items' => LanguageResource::collection($languageItems)->resolve($request),
            'next_cursor' => null,
            'has_more' => false,
        ]);
    }
}
