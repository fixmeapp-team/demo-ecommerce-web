<?php

declare(strict_types=1);

use App\Enums\LanguageCode;
use App\Models\Market;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('has one language', function () {
    expect(Market::query()->where('code', 'vn')->sole()->getLanguage())->toBe(LanguageCode::Vietnamese)
        ->and(Market::query()->where('code', 'intl')->sole()->getLanguage())->toBe(LanguageCode::English);
});

it('is refused by the database as a second default', function () {
    Market::query()->where('code', 'intl')->update(['is_default' => true]);
})->throws(UniqueConstraintViolationException::class);
