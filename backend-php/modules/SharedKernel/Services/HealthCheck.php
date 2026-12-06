<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Services;

use Modules\SharedKernel\Enums\HealthStatus;

/**
 * One readiness check reported by GET /v1/health.
 *
 * A module adds a check by tagging its class with
 * HealthCheckRunner::HEALTH_CHECK_TAG in its service provider.
 */
interface HealthCheck
{
    /**
     * Name shown in the report, such as "database". Fixed by the API contract.
     */
    public function getCheckName(): string;

    /**
     * Runs the check. Must not throw: report a failure as HealthStatus::Fail
     * and log the reason, because the response never shows error details.
     */
    public function runHealthCheck(): HealthStatus;
}
