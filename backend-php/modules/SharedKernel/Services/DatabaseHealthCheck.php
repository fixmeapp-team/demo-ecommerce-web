<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Services;

use Illuminate\Database\DatabaseManager;
use Modules\SharedKernel\Enums\HealthStatus;
use Psr\Log\LoggerInterface;
use Throwable;

/**
 * Checks that the default database connection answers a trivial query.
 *
 * The connect timeout comes from the connection's PDO::ATTR_TIMEOUT option
 * (DB_CONNECT_TIMEOUT), so an unreachable server fails fast.
 */
final class DatabaseHealthCheck implements HealthCheck
{
    public function __construct(
        private readonly DatabaseManager $databaseManager,
        private readonly LoggerInterface $logChannel,
    ) {}

    public function getCheckName(): string
    {
        return 'database';
    }

    public function runHealthCheck(): HealthStatus
    {
        try {
            $this->databaseManager->connection()->select('select 1');

            return HealthStatus::Ok;
        } catch (Throwable $checkError) {
            $this->logChannel->warning('Health check "database" failed.', ['exception' => $checkError]);

            return HealthStatus::Fail;
        }
    }
}
