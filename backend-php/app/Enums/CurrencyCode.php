<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * "Currency" in contracts/openapi.yaml: ISO 4217. v1 only accepts đồng, which
 * has no smaller unit, so every amount is a whole number.
 */
enum CurrencyCode: string
{
    case VietnameseDong = 'VND';
}
