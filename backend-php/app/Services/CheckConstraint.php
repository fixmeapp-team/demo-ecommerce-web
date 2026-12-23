<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Support\Facades\DB;

/**
 * Adds the CHECK constraints of contracts/database.md, which Laravel's schema
 * builder has no method for. They are named "<table>_<column>_check", so the
 * three backends create the same schema.
 *
 * SQLite cannot add a constraint to an existing table, so tests on in-memory
 * SQLite run without them.
 */
final class CheckConstraint
{
    /**
     * @param  string  $checkExpression  SQL condition, such as "price >= 0".
     */
    public static function addToColumn(string $tableName, string $columnName, string $checkExpression): void
    {
        if (DB::getDriverName() === 'sqlite') {
            return;
        }

        DB::statement("alter table {$tableName} add constraint {$tableName}_{$columnName}_check check ({$checkExpression})");
    }
}
