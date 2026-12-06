<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Providers;

use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;
use Modules\SharedKernel\Services\HealthCheck;
use Modules\SharedKernel\Services\HealthCheckRunner;
use ReflectionClass;

/**
 * Parent of every module's service provider. Does the wiring every module
 * needs, by convention:
 *
 * - Routes/api_v1.php is loaded under the /v1 prefix with the api middleware;
 * - Database/Migrations is loaded;
 * - the classes in $healthCheckItems are added to GET /v1/health.
 *
 * A module provider that overrides register() or boot() calls the parent.
 */
abstract class BaseServiceProvider extends ServiceProvider
{
    /** @var list<class-string<HealthCheck>> */
    protected array $healthCheckItems = [];

    public function register(): void
    {
        if ($this->healthCheckItems !== []) {
            $this->app->tag($this->healthCheckItems, HealthCheckRunner::HEALTH_CHECK_TAG);
        }
    }

    public function boot(): void
    {
        $routeFile = $this->getModulePath('Routes/api_v1.php');

        if (is_file($routeFile) && ! $this->app->routesAreCached()) {
            Route::prefix('v1')->middleware('api')->group($routeFile);
        }

        $migrationFolder = $this->getModulePath('Database/Migrations');

        if (is_dir($migrationFolder)) {
            $this->loadMigrationsFrom($migrationFolder);
        }
    }

    /**
     * Absolute path inside the module folder: the provider lives in
     * modules/<Module>/Providers, so the module is one level up.
     */
    protected function getModulePath(string $relativePath): string
    {
        $providerFile = (string) (new ReflectionClass(static::class))->getFileName();

        return dirname($providerFile, 2).'/'.$relativePath;
    }
}
