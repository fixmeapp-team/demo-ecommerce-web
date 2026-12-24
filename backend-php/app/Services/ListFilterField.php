<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\FilterValueType;

/**
 * A field a list may be filtered by, declared by each ListRequest:
 *
 * - filter[status]=paid,pending_payment   one value or any of several (comma);
 * - filter[price][gte]=1000               for integer and timestamp fields;
 * - filter[price][lte]=5000;
 * - filter[parent_id]=null                rows without a value, for nullable fields;
 * - filter[is_blocked]=true              rows with a value, with PRESENT_OPERATOR;
 * - filter[missing_language]=en          rows without a text in this language, with MISSING_TEXT_OPERATOR.
 */
final readonly class ListFilterField
{
    /**
     * @param  string|SortExpression  $columnName  The database column, such as "status", or SQL for a value of another table.
     * @param  list<string>  $enumValueItems  The allowed values of an EnumValue field.
     * @param  bool  $isNullable  Whether "null" is accepted, for rows where the column is NULL.
     * @param  int|null  $minimumValue  The lowest number an IntegerValue field accepts.
     * @param  string|null  $relationName  The Eloquent relation that has the column: rows with any matching related row.
     * @param  string  $filterOperator  How plain values are compared: one of the constants of FilterCondition.
     */
    public function __construct(
        public string|SortExpression $columnName,
        public FilterValueType $valueType,
        public array $enumValueItems = [],
        public bool $isNullable = false,
        public ?int $minimumValue = null,
        public ?string $relationName = null,
        public string $filterOperator = FilterCondition::IN_OPERATOR,
    ) {}
}
