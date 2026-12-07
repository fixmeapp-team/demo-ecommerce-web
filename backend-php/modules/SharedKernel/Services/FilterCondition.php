<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Services;

/**
 * One parsed filter: the column, how to compare it, and the database values.
 * Operator "in" matches any of the values; "gte" and "lte" have one value.
 */
final readonly class FilterCondition
{
    public const string IN_OPERATOR = 'in';

    public const string GTE_OPERATOR = 'gte';

    public const string LTE_OPERATOR = 'lte';

    /**
     * @param  list<int|bool|string>  $valueItems
     */
    public function __construct(
        public string $columnName,
        public string $filterOperator,
        public array $valueItems,
    ) {}
}
