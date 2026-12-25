<?php

declare(strict_types=1);

namespace App\Providers;

use App\Services\AdminNetworks;
use App\Services\CurrentMarket;
use App\Services\DatabaseHealthCheck;
use App\Services\DefaultLanguage;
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
        // One answer per request, and never the answer of an earlier one.
        $this->app->scoped(DefaultLanguage::class);
        $this->app->scoped(CurrentMarket::class);

        // Checks run by GET /v1/health. Modules add theirs through
        // BaseServiceProvider::$healthCheckItems.
        $this->app->tag([DatabaseHealthCheck::class], HealthCheckRunner::HEALTH_CHECK_TAG);
    }

    /**
     * A wrong list of networks stops the backend here, at the start. In production a missing one does too.
     */
    public function boot(): void
    {
        // Other commands may run without the settings of the server, such as those that build an image.
        $isServer = ! $this->app->runningInConsole() || $this->app->runningConsoleCommand('serve');
        AdminNetworks::read(needsDecision: $isServer && $this->app->isProduction());
        NetworkList::parse('TRUSTED_PROXIES', config('trustedproxy.proxies'));
    }
}
