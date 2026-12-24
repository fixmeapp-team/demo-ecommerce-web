<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * "Currency" in contracts/openapi.yaml: ISO 4217. Amounts are integers in the
 * smallest unit of their currency: 125000 is 125.000 ₫, and 1999 is $19.99.
 */
enum CurrencyCode: string
{
    case VietnameseDong = 'VND';
    case UsDollar = 'USD';

    /**
     * How many digits of an amount are behind the decimal point.
     */
    public function getDecimalCount(): int
    {
        return match ($this) {
            self::VietnameseDong => 0,
            self::UsDollar => 2,
        };
    }
}
