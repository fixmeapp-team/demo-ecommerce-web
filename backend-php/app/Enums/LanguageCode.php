<?php

declare(strict_types=1);

namespace App\Enums;

use App\Services\DefaultLanguage;

/**
 * The languages the API supports (contracts/openapi.yaml, GET /v1/languages).
 * One of them is the default, which admins choose: it is used when Accept-Language
 * is missing or names no supported language. Adding a case adds a language everywhere.
 */
enum LanguageCode: string
{
    case Vietnamese = 'vi';
    case English = 'en';

    public static function getDefault(): self
    {
        return app(DefaultLanguage::class)->read();
    }

    /**
     * Picks the supported language the client prefers most, following the
     * q-values of an Accept-Language header such as "en-US,en;q=0.9,vi;q=0.8".
     * A region ("en-US") matches its base language ("en").
     */
    public static function findFromAcceptLanguage(?string $headerText): self
    {
        if ($headerText === null || trim($headerText) === '') {
            return self::getDefault();
        }

        $weightMap = [];

        foreach (explode(',', $headerText) as $rangePosition => $languageRange) {
            $rangeParts = array_map(trim(...), explode(';', $languageRange));
            $baseLanguage = strtolower(explode('-', $rangeParts[0])[0]);
            $qualityWeight = 1.0;

            foreach (array_slice($rangeParts, 1) as $rangeParameter) {
                if (str_starts_with($rangeParameter, 'q=')) {
                    $qualityWeight = (float) substr($rangeParameter, 2);
                }
            }

            $supportedLanguage = self::tryFrom($baseLanguage);

            if ($supportedLanguage === null || $qualityWeight <= 0.0) {
                continue;
            }

            // Earlier ranges win ties, as clients list them in order of preference.
            $sortWeight = $qualityWeight - $rangePosition / 1000;

            if (! isset($weightMap[$supportedLanguage->value]) || $weightMap[$supportedLanguage->value] < $sortWeight) {
                $weightMap[$supportedLanguage->value] = $sortWeight;
            }
        }

        if ($weightMap === []) {
            return self::getDefault();
        }

        arsort($weightMap);

        return self::from((string) array_key_first($weightMap));
    }

    /**
     * The language's own name for itself, shown in language pickers.
     */
    public function getNativeName(): string
    {
        return match ($this) {
            self::Vietnamese => 'Tiếng Việt',
            self::English => 'English',
        };
    }

    public function isDefault(): bool
    {
        return $this === self::getDefault();
    }
}
