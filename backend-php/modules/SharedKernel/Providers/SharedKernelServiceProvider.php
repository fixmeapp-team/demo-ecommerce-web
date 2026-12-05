<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Providers;

use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;
use Modules\SharedKernel\Services\DatabaseHealthCheck;
use Modules\SharedKernel\Services\HealthCheckRunner;

final class SharedKernelServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->tag([DatabaseHealthCheck::class], HealthCheckRunner::HEALTH_CHECK_TAG);
    }

    public function boot(): void
    {
        Route::prefix('v1')
            ->middleware('api')
            ->group(__DIR__.'/../Routes/api_v1.php');
    }
}
