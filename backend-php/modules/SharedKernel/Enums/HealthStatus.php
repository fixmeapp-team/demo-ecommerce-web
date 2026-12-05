<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Enums;

/**
 * Result of a health check. The values are fixed by the API contract.
 */
enum HealthStatus: string
{
    case Ok = 'ok';
    case Fail = 'fail';
}
