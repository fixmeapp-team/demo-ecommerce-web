<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Providers;

use Modules\SharedKernel\Services\DatabaseHealthCheck;

final class SharedKernelServiceProvider extends BaseServiceProvider
{
    protected array $healthCheckItems = [
        DatabaseHealthCheck::class,
    ];
}
