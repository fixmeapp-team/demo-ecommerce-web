<?php

declare(strict_types=1);

namespace App\Rules;

use App\Enums\LanguageCode;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Fails with "missing_default_language" when a multi-language text would have
 * no text in the default language of the shop ("LocalizedText" in contracts/openapi.yaml).
 */
final readonly class MissingDefaultLanguage implements ValidationRule
{
    /**
     * @param  array<string, string>  $storedTextMap  The current text, which an update only adds to.
     */
    public function __construct(private array $storedTextMap = []) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $defaultText = [...$this->storedTextMap, ...(array) $value][LanguageCode::getDefault()->value] ?? null;

        if ($defaultText === null || $defaultText === '') {
            $fail('problem.field_errors.missing_default_language')->translate();
        }
    }
}
