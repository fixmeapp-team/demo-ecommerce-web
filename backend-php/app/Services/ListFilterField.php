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
 * - filter[parent_id]=null                rows without a value, for nullable fields.
 */
final readonly class ListFilterField
{
    /**
     * @param  string  $columnName  The database column, such as "status".
     * @param  list<string>  $enumValueItems  The allowed values of an EnumValue field.
     * @param  bool  $isNullable  Whether "null" is accepted, for rows where the column is NULL.
     * @param  int|null  $minimumValue  The lowest number an IntegerValue field accepts.
     */
    public function __construct(
        public string $columnName,
        public FilterValueType $valueType,
        public array $enumValueItems = [],
        public bool $isNullable = false,
        public ?int $minimumValue = null,
    ) {}
}
