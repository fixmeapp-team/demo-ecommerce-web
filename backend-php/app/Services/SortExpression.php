<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Contracts\Database\Query\Expression;

/**
 * SQL that a list can be sorted by, filtered by and searched in like a column of its table.
 */
interface SortExpression extends Expression
{
    /**
     * Names the selected sort value. It includes what the value depends on, such as the
     * language, so that a cursor for another order is refused.
     */
    public function getAliasName(): string;
}
