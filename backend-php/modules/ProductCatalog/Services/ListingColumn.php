<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Services;

use App\Models\Market;
use App\Services\SortExpression;
use Illuminate\Database\Grammar;
use Illuminate\Database\Query\Grammars\SQLiteGrammar;

/**
 * The name or price of a product in one market, or whether it is offered there, for lists of
 * products. A subquery and not a join: both tables have columns such as "id" and "created_at".
 */
final readonly class ListingColumn implements SortExpression
{
    private function __construct(
        private string $columnName,
        private Market $market,
    ) {}

    public static function forName(Market $market): self
    {
        return new self('name', $market);
    }

    public static function forPrice(Market $market): self
    {
        return new self('price', $market);
    }

    /** 1 when shoppers of the market see the listing, or else 0: hidden, removed or never there. */
    public static function forOffer(Market $market): self
    {
        return new self('is_active', $market);
    }

    public function getAliasName(): string
    {
        return "sort_{$this->columnName}_{$this->market->code}";
    }

    public function getValue(Grammar $grammar): string
    {
        $listingValue = sprintf(
            '(select %s from %s where %s = %s and %s = %s and %s is null)',
            $grammar->wrap("product_listings.{$this->columnName}"),
            $grammar->wrapTable('product_listings'),
            $grammar->wrap('product_listings.product_id'),
            $grammar->wrap('products.id'),
            $grammar->wrap('product_listings.market_id'),
            $grammar->quoteString($this->market->id),
            $grammar->wrap('product_listings.deleted_at'),
        );

        if ($this->columnName === 'is_active') {
            return "coalesce({$listingValue}, 0)";
        }

        // SQLite, in tests only, compares text like MySQL does: without looking at the case.
        return $listingValue.($grammar instanceof SQLiteGrammar ? ' collate nocase' : '');
    }
}
