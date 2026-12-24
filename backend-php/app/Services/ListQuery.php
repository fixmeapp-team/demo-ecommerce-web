<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Contracts\Database\Query\Expression;

/**
 * A list request's parameters, checked and converted for the database: what
 * CursorPaginator needs to fetch one page. Built by ListRequest.
 */
final readonly class ListQuery
{
    /**
     * @param  list<SortTerm>  $sortTermItems  The requested order, then the id as the last key.
     * @param  list<FilterCondition>  $filterConditionItems
     * @param  list<string|Expression>  $searchColumnItems  Columns that "q" is matched against.
     * @param  list<string>  $includeRelationItems  Eloquent relations to load.
     */
    public function __construct(
        public int $pageLimit,
        public ?string $cursorToken,
        public array $sortTermItems,
        public array $filterConditionItems = [],
        public ?string $searchText = null,
        public array $searchColumnItems = [],
        public array $includeRelationItems = [],
        public bool $includeTotal = false,
    ) {}

    /**
     * Fingerprint of everything that decides which rows a page holds, and in
     * which order. A cursor is valid only with the same fingerprint, so
     * changing sort, filters or search with an old cursor is refused.
     */
    public function makeSignature(): string
    {
        $signatureSource = json_encode([
            array_map(fn (SortTerm $sortTerm): array => [$sortTerm->columnName, $sortTerm->isDescending], $this->sortTermItems),
            array_map(
                fn (FilterCondition $filterCondition): array => [$filterCondition->columnName, $filterCondition->filterOperator, $filterCondition->valueItems],
                $this->filterConditionItems,
            ),
            $this->searchText,
        ], JSON_THROW_ON_ERROR);

        return substr(hash('sha256', $signatureSource), 0, 16);
    }
}
