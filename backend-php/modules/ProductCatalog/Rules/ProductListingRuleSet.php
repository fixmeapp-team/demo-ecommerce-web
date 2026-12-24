<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Rules;

use App\Models\Market;
use App\Rules\NotSupported;
use Modules\ProductCatalog\Models\ProductListing;

/**
 * Validation rules for what a product is called and costs in one market.
 */
final class ProductListingRuleSet
{
    /**
     * @param  Market|null  $market  Null when it is not known: then the currency cannot be checked.
     * @param  string  $fieldPrefix  Such as "listings.0.", for a listing inside another body.
     * @return array<string, list<mixed>>
     */
    public static function make(?Market $market, string $fieldPrefix = ''): array
    {
        return [
            "{$fieldPrefix}name" => ['bail', 'required', 'string', 'max:'.ProductListing::MAX_TEXT_LENGTH],
            "{$fieldPrefix}description" => ['bail', 'nullable', 'string', 'max:'.ProductListing::MAX_TEXT_LENGTH],
            "{$fieldPrefix}price" => ['bail', 'required', 'integer:strict', 'min:0', 'max:'.ProductListing::MAX_PRICE],
            // It follows from the market. A client that sends it says what it thinks the price means.
            "{$fieldPrefix}currency" => ['bail', 'sometimes', 'required', ...($market === null ? [] : [new NotSupported([$market->currency->value])])],
            "{$fieldPrefix}is_active" => ['bail', 'sometimes', 'required', 'boolean:strict'],
        ];
    }
}
