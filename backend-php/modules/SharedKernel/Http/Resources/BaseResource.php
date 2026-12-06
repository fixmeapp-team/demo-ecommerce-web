<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Http\Resources;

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
}
