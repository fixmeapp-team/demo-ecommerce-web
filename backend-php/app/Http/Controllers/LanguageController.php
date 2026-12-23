<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\LanguageCode;
use App\Http\Resources\LanguageResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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
