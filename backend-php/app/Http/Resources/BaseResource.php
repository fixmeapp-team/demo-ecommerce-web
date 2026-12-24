<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Carbon\CarbonImmutable;
use DateTimeInterface;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Parent of every API resource. Laravel wraps resources in {"data": ...} by
 * default; the API contract has no such wrapper. Lists use the contract's
 * {"items", "next_cursor", "has_more"} shape from the cursor paginator, not
 * resource collections.
 */
abstract class BaseResource extends JsonResource
{
    /** @var string|null */
    public static $wrap = null;

    /**
     * RFC 3339 in UTC with "Z", as the contract requires: 2026-12-05T08:30:00Z.
     */
    protected function formatTimestamp(?DateTimeInterface $timestampValue): ?string
    {
        return $timestampValue === null
            ? null
            : CarbonImmutable::instance($timestampValue)->utc()->format('Y-m-d\TH:i:s\Z');
    }
}
