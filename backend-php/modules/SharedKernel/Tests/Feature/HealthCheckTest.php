<?php

declare(strict_types=1);

use Illuminate\Support\Facades\DB;
use Modules\SharedKernel\Enums\HealthStatus;
use Modules\SharedKernel\Services\HealthCheck;
use Modules\SharedKernel\Services\HealthCheckRunner;

// The expected text below is English; the API's default language is Vietnamese.
beforeEach(fn () => $this->withHeader('Accept-Language', 'en'));

/**
 * Points the default connection at a SQLite file that cannot exist, so every
 * query fails the way an unreachable database server does.
 */
function breakDatabaseConnection(): void
{
    config(['database.connections.sqlite.database' => '/nonexistent-health-dir/broken.sqlite']);
    DB::purge('sqlite');
}

/**
 * Registers an extra health check, as another module would in its service provider.
 */
function addExtraHealthCheck(string $checkName, HealthStatus $checkStatus): void
{
    $extraCheck = new class($checkName, $checkStatus) implements HealthCheck
    {
        public function __construct(
            private readonly string $checkName,
            private readonly HealthStatus $checkStatus,
        ) {}

        public function getCheckName(): string
        {
            return $this->checkName;
        }

        public function runHealthCheck(): HealthStatus
        {
            return $this->checkStatus;
        }
    };

    app()->instance('test.extra_health_check', $extraCheck);
    app()->tag(['test.extra_health_check'], HealthCheckRunner::HEALTH_CHECK_TAG);
}

describe('GET /up (liveness)', function () {
    it('answers 200 while the app is running', function () {
        $this->get('/up')->assertOk();
    });

    it('answers HEAD requests', function () {
        $this->call('HEAD', '/up')->assertOk();
    });
});

describe('GET /v1/health (readiness)', function () {
    it('reports ok when the database answers', function () {
        $this->getJson('/v1/health')
            ->assertOk()
            ->assertHeader('Content-Type', 'application/json')
            ->assertExactJson([
                'status' => 'ok',
                'checks' => [['name' => 'database', 'status' => 'ok']],
            ]);
    });

    it('answers 503 problem details when the database is down', function () {
        breakDatabaseConnection();

        $this->getJson('/v1/health')
            ->assertServiceUnavailable()
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson([
                'type' => '/problems/service_unavailable',
                'title' => 'Service unavailable',
                'status' => 503,
                'code' => 'service_unavailable',
                'detail' => '1 health check failed',
                'checks' => [['name' => 'database', 'status' => 'fail']],
            ]);
    });

    it('never shows error details, paths or versions', function () {
        breakDatabaseConnection();

        $responseText = $this->getJson('/v1/health')->getContent();

        expect($responseText)
            ->not->toContain('nonexistent-health-dir')
            ->not->toContain('SQLSTATE')
            ->not->toContain('exception')
            ->not->toContain(app()->version());
    });

    it('is never cached', function () {
        $this->getJson('/v1/health')->assertHeader('Cache-Control', 'no-store, private');
    });

    it('rejects other methods', function () {
        $this->postJson('/v1/health')->assertMethodNotAllowed();
    });

    it('needs no authentication and ignores the request language', function () {
        $this->getJson('/v1/health', ['Accept-Language' => 'fr'])
            ->assertOk()
            ->assertJsonPath('status', 'ok');
    });

    it('is not rate limited', function () {
        foreach (range(1, 100) as $requestNumber) {
            $this->getJson('/v1/health')->assertOk();
        }
    });

    it('includes checks that other modules register', function () {
        addExtraHealthCheck('search_index', HealthStatus::Ok);

        $this->getJson('/v1/health')
            ->assertOk()
            ->assertJsonPath('checks', [
                ['name' => 'database', 'status' => 'ok'],
                ['name' => 'search_index', 'status' => 'ok'],
            ]);
    });

    it('fails when any registered check fails', function () {
        addExtraHealthCheck('search_index', HealthStatus::Fail);

        $this->getJson('/v1/health')
            ->assertServiceUnavailable()
            ->assertJsonPath('detail', '1 health check failed')
            ->assertJsonPath('checks.1', ['name' => 'search_index', 'status' => 'fail']);
    });

    it('counts every failed check in the detail', function () {
        breakDatabaseConnection();
        addExtraHealthCheck('search_index', HealthStatus::Fail);

        $this->getJson('/v1/health')
            ->assertServiceUnavailable()
            ->assertJsonPath('detail', '2 health checks failed');
    });
});
