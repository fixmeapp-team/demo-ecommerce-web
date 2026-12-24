<?php

declare(strict_types=1);

namespace App\Services;

/**
 * One parsed filter: the column, how to compare it, and the database values.
 * Operator "in" matches any of the values; "gte" and "lte" have one value.
 * "present" has true (the column has a value), false, or both.
 * "missing_text" has language codes: a multi-language text without one of them.
 */
final readonly class FilterCondition
{
    public const string IN_OPERATOR = 'in';

    public const string PRESENT_OPERATOR = 'present';

    public const string MISSING_TEXT_OPERATOR = 'missing_text';

    public const string GTE_OPERATOR = 'gte';

    public const string LTE_OPERATOR = 'lte';

    /**
     * @param  list<int|bool|string|null>  $valueItems  Null, only with "in", matches rows without a value.
     * @param  string|null  $relationName  The relation that has the column, when it is not the row itself.
     */
    public function __construct(
        public string|SortExpression $columnName,
        public string $filterOperator,
        public array $valueItems,
        public ?string $relationName = null,
    ) {}

    /** The same text for the same column. */
    public function getColumnLabel(): string
    {
        return $this->columnName instanceof SortExpression ? $this->columnName->getAliasName() : $this->columnName;
    }
}
