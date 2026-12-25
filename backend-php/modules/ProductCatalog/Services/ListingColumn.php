<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Services;

use App\Models\Market;
use App\Services\SortExpression;
use Illuminate\Database\Grammar;
use Illuminate\Database\Query\Grammars\SQLiteGrammar;

/**
 * The name or price of a product in one market, for lists of products. A subquery and
 * not a join: both tables have columns such as "id" and "created_at".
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

    public function getAliasName(): string
    {
        return "sort_{$this->columnName}_{$this->market->code}";
    }

    public function getValue(Grammar $grammar): string
    {
        // SQLite, in tests only, compares text like MySQL does: without looking at the case.
        return sprintf(
            '(select %s from %s where %s = %s and %s = %s)',
            $grammar->wrap("product_listings.{$this->columnName}"),
            $grammar->wrapTable('product_listings'),
            $grammar->wrap('product_listings.product_id'),
            $grammar->wrap('products.id'),
            $grammar->wrap('product_listings.market_id'),
            $grammar->quoteString($this->market->id),
        ).($grammar instanceof SQLiteGrammar ? ' collate nocase' : '');
    }
}
