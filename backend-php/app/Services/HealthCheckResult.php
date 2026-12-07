<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\HealthStatus;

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
