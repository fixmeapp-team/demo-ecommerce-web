<?php

declare(strict_types=1);

use App\Enums\CurrencyCode;

it('knows the smallest unit of each currency', function () {
    expect(CurrencyCode::VietnameseDong->getDecimalCount())->toBe(0)
        ->and(CurrencyCode::UsDollar->getDecimalCount())->toBe(2);
});

it('refuses an unknown currency', function () {
    CurrencyCode::from('EUR');
})->throws(ValueError::class);
