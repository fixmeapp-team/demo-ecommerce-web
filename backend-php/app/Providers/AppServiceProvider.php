<?php

declare(strict_types=1);

namespace App\Providers;

use App\Services\DatabaseHealthCheck;
use App\Services\HealthCheckRunner;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Checks run by GET /v1/health. Modules add theirs through
        // BaseServiceProvider::$healthCheckItems.
        $this->app->tag([DatabaseHealthCheck::class], HealthCheckRunner::HEALTH_CHECK_TAG);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
