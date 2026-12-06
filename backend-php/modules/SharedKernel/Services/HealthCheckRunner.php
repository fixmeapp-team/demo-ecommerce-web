<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Services;

use Illuminate\Contracts\Container\Container;

/**
 * Runs every health check that a module has tagged with HEALTH_CHECK_TAG.
 */
final class HealthCheckRunner
{
    public const string HEALTH_CHECK_TAG = 'shared_kernel.health_checks';

    public function __construct(private readonly Container $appContainer) {}

    /**
     * @return list<HealthCheckResult>
     */
    public function runAllChecks(): array
    {
        $resultItems = [];

        /** @var HealthCheck $healthCheck */
        foreach ($this->appContainer->tagged(self::HEALTH_CHECK_TAG) as $healthCheck) {
            $resultItems[] = new HealthCheckResult(
                $healthCheck->getCheckName(),
                $healthCheck->runHealthCheck(),
            );
        }

        return $resultItems;
    }
}
