<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Services;

use Modules\SharedKernel\Enums\HealthStatus;

final readonly class HealthCheckResult
{
    public function __construct(
        public string $checkName,
        public HealthStatus $checkStatus,
    ) {}

    /**
     * @return array{name: string, status: string}
     */
    public function toWireArray(): array
    {
        return [
            'name' => $this->checkName,
            'status' => $this->checkStatus->value,
        ];
    }
}
