<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;

// config/cors.php: which web pages may call the API.

uses(RefreshDatabase::class);

const WEB_APP_ORIGIN = 'http://localhost:5173';

beforeEach(fn () => $this->withHeader('Origin', WEB_APP_ORIGIN));

it('lets the web app read answers', function () {
    $this->getJson('/v1/languages')
        ->assertOk()
        ->assertHeader('Access-Control-Allow-Origin', WEB_APP_ORIGIN)
        ->assertHeader('Access-Control-Expose-Headers', 'Content-Language, Content-Market, Retry-After')
        ->assertHeaderMissing('Access-Control-Allow-Credentials');
});

it('answers the preflight of every method the API uses', function (string $httpMethod) {
    $preflightResponse = $this->withHeaders([
        'Access-Control-Request-Method' => $httpMethod,
        'Access-Control-Request-Headers' => 'accept-language,authorization,content-type,idempotency-key',
    ])->options('/v1/me/orders');

    $preflightResponse->assertNoContent()->assertHeader('Access-Control-Allow-Origin', WEB_APP_ORIGIN);
    expect($preflightResponse->headers->get('Access-Control-Allow-Methods'))->toContain($httpMethod)
        ->and(strtolower((string) $preflightResponse->headers->get('Access-Control-Allow-Headers')))
        ->toContain('accept-language', 'authorization', 'content-type', 'idempotency-key');
})->with(['GET', 'POST', 'PATCH', 'DELETE']);

it('gives other origins no permission', function (array $allowedOriginItems) {
    config(['cors.allowed_origins' => $allowedOriginItems]);

    $allowedOrigin = $this->withHeader('Origin', 'https://evil.example')->getJson('/v1/languages')
        ->headers->get('Access-Control-Allow-Origin');

    expect($allowedOrigin)->not->toBe('https://evil.example')->not->toBe('*');
})->with(['one origin' => [[WEB_APP_ORIGIN]], 'two origins' => [[WEB_APP_ORIGIN, 'https://shop.example.com']]]);

it('names only the origin that asked when several are allowed', function () {
    config(['cors.allowed_origins' => ['https://shop.example.com', WEB_APP_ORIGIN]]);

    $this->getJson('/v1/languages')->assertHeader('Access-Control-Allow-Origin', WEB_APP_ORIGIN);
});

it('lets the web app read errors', function (string $httpMethod, string $requestPath, int $expectedStatus) {
    $this->json($httpMethod, $requestPath)
        ->assertStatus($expectedStatus)
        ->assertHeader('Access-Control-Allow-Origin', WEB_APP_ORIGIN);
})->with([
    'wrong query' => ['GET', '/v1/products?sort=colour', 400],
    'no token' => ['GET', '/v1/me', 401],
    'unknown path' => ['GET', '/v1/nope', 404],
    'wrong method' => ['PUT', '/v1/me', 405],
    'wrong fields' => ['POST', '/v1/auth/register', 422],
]);

it('lets the web app read how long to wait', function () {
    config(['auth.rate_limits.register' => 1]);
    $this->postJson('/v1/auth/register');

    $this->postJson('/v1/auth/register')
        ->assertTooManyRequests()
        ->assertHeader('Retry-After')
        ->assertHeader('Access-Control-Allow-Origin', WEB_APP_ORIGIN)
        ->assertHeader('Access-Control-Expose-Headers', 'Content-Language, Content-Market, Retry-After');
});

it('lets the web app read a server error', function () {
    Route::middleware('api')->get('/v1/probe-crash', fn () => throw new RuntimeException('Broken'));

    $this->getJson('/v1/probe-crash')->assertInternalServerError()->assertHeader('Access-Control-Allow-Origin', WEB_APP_ORIGIN);
});
