<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Services;

/**
 * One key of a list's order: "-price" is the column "price", descending.
 */
final readonly class SortTerm
{
    public function __construct(
        public string $columnName,
        public bool $isDescending,
    ) {}

    public function getDirection(): string
    {
        return $this->isDescending ? 'desc' : 'asc';
    }

    /**
     * The comparison that finds the rows after a given row in this order.
     */
    public function getAfterOperator(): string
    {
        return $this->isDescending ? '<' : '>';
    }
}
