<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Services;

/**
 * What an address needs in one country. Only for countries we know: mistakes there would be
 * noticed when the parcel comes back. For others nothing is required that might not exist there.
 * The same list is in contracts/openapi.yaml, "ShippingAddress".
 */
final readonly class CountryAddressRule
{
    /** Country => regular expression for its postal codes, which are then required. */
    private const array POSTAL_PATTERN_MAP = [
        'AU' => '/^\d{4}$/D',
        'CA' => '/^[A-Z]\d[A-Z] ?\d[A-Z]\d$/iD',
        'DE' => '/^\d{5}$/D',
        'FR' => '/^\d{5}$/D',
        'GB' => '/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/iD',
        'JP' => '/^\d{3}-?\d{4}$/D',
        'KR' => '/^\d{5}$/D',
        'NL' => '/^\d{4} ?[A-Z]{2}$/iD',
        'SG' => '/^\d{6}$/D',
        'US' => '/^\d{5}(-\d{4})?$/D',
    ];

    private const array REGION_COUNTRY_ITEMS = ['AU', 'CA', 'JP', 'US'];

    private function __construct(public bool $isRegionRequired, public ?string $postalPattern) {}

    public static function findForCountry(string $countryCode): self
    {
        return new self(in_array($countryCode, self::REGION_COUNTRY_ITEMS, true), self::POSTAL_PATTERN_MAP[$countryCode] ?? null);
    }
}
