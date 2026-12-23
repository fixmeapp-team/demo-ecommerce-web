<?php

declare(strict_types=1);

namespace App\Rules;

use App\Enums\LanguageCode;

/**
 * Validation rules for a multi-language field ("LocalizedTextInput" in
 * contracts/openapi.yaml), such as {"vi": "Điện thoại", "en": "Phone"}.
 */
final class TranslatedTextRuleSet
{
    public const int MAX_TEXT_LENGTH = 2000;

    /**
     * @param  list<string>  $presenceRuleItems  Such as ["required"] or ["sometimes", "required"].
     * @param  array<string, string>  $storedTextMap  The current text, when updating.
     * @return array<string, list<mixed>>
     */
    public static function make(string $fieldName, array $presenceRuleItems, array $storedTextMap = []): array
    {
        $languageValueItems = array_column(LanguageCode::cases(), 'value');
        $ruleMap = [
            $fieldName => ['bail', ...$presenceRuleItems, 'array:'.implode(',', $languageValueItems), new MissingDefaultLanguage($storedTextMap)],
        ];

        foreach ($languageValueItems as $languageValue) {
            // An empty default text is reported once, as missing_default_language.
            $ruleMap["{$fieldName}.{$languageValue}"] = $languageValue === LanguageCode::getDefault()->value
                ? ['bail', 'nullable', 'string', 'max:'.self::MAX_TEXT_LENGTH]
                : ['bail', 'sometimes', 'required', 'string', 'max:'.self::MAX_TEXT_LENGTH];
        }

        return $ruleMap;
    }
}
