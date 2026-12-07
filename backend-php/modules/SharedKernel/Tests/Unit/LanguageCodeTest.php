<?php

declare(strict_types=1);

use Modules\SharedKernel\Enums\LanguageCode;

it('picks the language from Accept-Language', function (?string $headerText, LanguageCode $expectedLanguage) {
    expect(LanguageCode::findFromAcceptLanguage($headerText))->toBe($expectedLanguage);
})->with([
    'no header' => [null, LanguageCode::Vietnamese],
    'empty header' => ['', LanguageCode::Vietnamese],
    'english' => ['en', LanguageCode::English],
    'vietnamese' => ['vi', LanguageCode::Vietnamese],
    'region of a supported language' => ['en-US', LanguageCode::English],
    'upper case' => ['EN-GB', LanguageCode::English],
    'unsupported language' => ['fr', LanguageCode::Vietnamese],
    'wildcard' => ['*', LanguageCode::Vietnamese],
    'highest q-value wins' => ['vi;q=0.5, en;q=0.9', LanguageCode::English],
    'first wins a tie' => ['en, vi', LanguageCode::English],
    'skips unsupported ones' => ['fr-FR, fr;q=0.9, en;q=0.8, vi;q=0.7', LanguageCode::English],
    'q=0 means not acceptable' => ['en;q=0, fr', LanguageCode::Vietnamese],
    'garbage' => [';;,,q=', LanguageCode::Vietnamese],
]);

it('describes every language in its own words', function () {
    expect(LanguageCode::Vietnamese->getNativeName())->toBe('Tiếng Việt')
        ->and(LanguageCode::English->getNativeName())->toBe('English')
        ->and(LanguageCode::Vietnamese->isDefault())->toBeTrue()
        ->and(LanguageCode::English->isDefault())->toBeFalse();
});
