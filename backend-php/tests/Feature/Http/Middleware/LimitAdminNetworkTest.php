<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

beforeEach(function () {
    config(['admin.allowed_networks' => '10.0.0.0/8']);
    $this->withHeaders(['Accept-Language' => 'en', 'Origin' => ADMIN_APP_ORIGIN]);
    useAdminSession();
});

it('answers chosen networks as usual', function () {
    $this->withServerVariables(['REMOTE_ADDR' => '10.1.2.3'])->getJson('/v1/admin/products')->assertOk();
});

it('answers other networks as if no admin path existed', function (string $httpMethod, string $urlPath) {
    $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.7']);
    $unknownMap = $this->json($httpMethod, '/v1/nothing-here')->assertNotFound()->json();

    $answerMap = $this->json($httpMethod, $urlPath)->assertNotFound()->assertCookieMissing('admin_session')->json();

    expect(Arr::except($answerMap, ['trace_id', 'instance']))->toBe(Arr::except($unknownMap, ['trace_id', 'instance']));
})->with([
    'sign-in' => ['POST', '/v1/admin/session'],
    'session' => ['GET', '/v1/admin/session'],
    'list' => ['GET', '/v1/admin/products'],
    'wrong method' => ['PUT', '/v1/admin/products'],
    'unknown path' => ['GET', '/v1/admin/nothing-here'],
    'encoded path' => ['GET', '/v1/%61dmin/products'],
    'the folder itself' => ['GET', '/v1/admin'],
]);

it('hides every admin route from other networks', function () {
    $adminRoutes = collect(Route::getRoutes()->getRoutes())->filter(fn ($adminRoute) => Str::startsWith($adminRoute->uri(), 'v1/admin'));
    expect($adminRoutes->count())->toBeGreaterThan(20);

    foreach ($adminRoutes as $adminRoute) {
        $urlPath = '/'.preg_replace('/{\w+}/', (string) Str::uuid7(), $adminRoute->uri());
        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.7'])
            ->json($adminRoute->methods()[0], $urlPath)->assertNotFound()->assertJsonPath('code', 'not_found');
    }
});

it('answers other networks before it reads the body', function () {
    $this->call('POST', '/v1/admin/session', server: ['REMOTE_ADDR' => '203.0.113.7', 'CONTENT_TYPE' => 'application/json'], content: '{broken')->assertNotFound();
});

it('leaves the shop open for everyone', function () {
    $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.7'])->getJson('/v1/products')->assertOk();
});

it('ignores a made-up address', function (string $headerName, string $headerValue) {
    $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.7'])
        ->getJson('/v1/admin/products', [$headerName => $headerValue])->assertNotFound();
})->with([['X-Forwarded-For', '10.1.2.3'], ['Forwarded', 'for=10.1.2.3'], ['X-Real-IP', '10.1.2.3'], ['Client-IP', '10.1.2.3']]);

it('uses the address that a trusted proxy names', function (string $forwardedText, int $statusCode) {
    config(['trustedproxy.proxies' => '192.0.2.0/24']);

    $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.10'])
        ->getJson('/v1/admin/products', ['X-Forwarded-For' => $forwardedText])->assertStatus($statusCode);
})->with([
    'allowed' => ['10.1.2.3', 200],
    'not allowed' => ['203.0.113.7', 404],
    // The proxy adds the real address at the end.
    'allowed one made up by the caller' => ['10.1.2.3, 203.0.113.7', 404],
]);

it('has no limit without the setting, or when it says so', function (string $allowedNetworks) {
    config(['admin.allowed_networks' => $allowedNetworks]);

    $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.7'])->getJson('/v1/admin/products')->assertOk();
})->with(['', 'any']);

it('opens nothing in production without a decision', function () {
    config(['admin.allowed_networks' => '']);
    $this->app->detectEnvironment(fn () => 'production');

    $this->getJson('/v1/admin/products')->assertInternalServerError();
    config(['admin.allowed_networks' => 'any']);
    $this->getJson('/v1/admin/products')->assertOk();
});
