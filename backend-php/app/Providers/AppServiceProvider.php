<?php

declare(strict_types=1);

namespace App\Providers;

use App\Services\DatabaseHealthCheck;
use App\Services\HealthCheckRunner;
use App\Services\NetworkList;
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
     * A wrong list of networks stops the backend here, at the start.
     */
    public function boot(): void
    {
        NetworkList::parse('ADMIN_ALLOWED_NETWORKS', config('admin.allowed_networks'));
        NetworkList::parse('TRUSTED_PROXIES', config('trustedproxy.proxies'));
    }
}
