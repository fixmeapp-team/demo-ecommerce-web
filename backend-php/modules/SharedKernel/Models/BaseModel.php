<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Models;

use Carbon\CarbonImmutable;
use DateTimeInterface;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/**
 * Parent of every model. Framework defaults only, never business logic.
 *
 * - Primary keys are UUID v7 strings (HasUuids generates v7 since Laravel 12),
 *   so ids sort by creation time, as the API contract requires.
 * - Dates are serialized as RFC 3339 in UTC with "Z": 2026-12-05T08:30:00Z.
 */
abstract class BaseModel extends Model
{
    use HasUuids;

    protected function serializeDate(DateTimeInterface $date): string
    {
        return CarbonImmutable::instance($date)->utc()->format('Y-m-d\TH:i:s\Z');
    }
}
