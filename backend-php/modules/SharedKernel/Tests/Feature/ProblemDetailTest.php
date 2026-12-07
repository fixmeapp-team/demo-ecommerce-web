<?php

declare(strict_types=1);

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Context;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;

// English text keeps the expectations readable; LanguageTest covers Vietnamese.
beforeEach(fn () => $this->withHeader('Accept-Language', 'en'));

function addProbeRoute(string $probePath, Closure $routeAction, string $httpMethod = 'get'): void
{
    Route::middleware('api')->{$httpMethod}('/v1/'.$probePath, $routeAction);
}

it('answers each framework error with the contract code', function (Closure $routeAction, int $expectedStatus, string $expectedCode, string $expectedTitle) {
    addProbeRoute('probe-error', $routeAction);

    $this->getJson('/v1/probe-error')
        ->assertStatus($expectedStatus)
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertExactJson([
            'type' => "/problems/{$expectedCode}",
            'title' => $expectedTitle,
            'status' => $expectedStatus,
            'code' => $expectedCode,
        ]);
})->with([
    'not signed in' => [fn () => throw new AuthenticationException, 401, 'unauthenticated', 'Sign in to continue'],
    'not allowed' => [fn () => throw new AuthorizationException('Secret policy reason'), 403, 'forbidden', 'You are not allowed to do this'],
    'missing model' => [fn () => throw (new ModelNotFoundException)->setModel('App\\Secret\\Model'), 404, 'not_found', 'Not found'],
    'unknown status' => [fn () => abort(413), 413, 'content_too_large', 'Content too large'],
]);

it('answers a wrong method with 405 method_not_allowed', function () {
    $this->postJson('/v1/languages')
        ->assertMethodNotAllowed()
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertJsonPath('code', 'method_not_allowed');
});

it('keeps Retry-After on 429 rate_limited', function () {
    addProbeRoute('probe-throttle', fn () => throw new TooManyRequestsHttpException(30));

    $this->getJson('/v1/probe-throttle')
        ->assertTooManyRequests()
        ->assertHeader('Retry-After', '30')
        ->assertJsonPath('code', 'rate_limited')
        ->assertJsonPath('title', 'Too many attempts');
});

it('answers malformed JSON with 400 bad_request', function () {
    addProbeRoute('probe-json', fn (Request $request) => $request->all(), 'post');

    $this->call('POST', '/v1/probe-json', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT_LANGUAGE' => 'en'], '{"email": ')
        ->assertBadRequest()
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertJsonPath('code', 'bad_request')
        ->assertJsonPath('detail', 'The request body is not valid JSON.');
});

it('accepts valid and empty JSON bodies', function () {
    addProbeRoute('probe-json', fn (Request $request) => $request->all(), 'post');

    $this->postJson('/v1/probe-json', ['probe_name' => 'valid'])->assertOk();
    $this->call('POST', '/v1/probe-json', [], [], [], ['CONTENT_TYPE' => 'application/json'], '')->assertOk();
});

describe('validation errors', function () {
    beforeEach(function () {
        Schema::create('probe_accounts', function (Blueprint $probeTable) {
            $probeTable->id();
            $probeTable->string('email');
        });
        DB::table('probe_accounts')->insert(['email' => 'taken@example.com']);

        addProbeRoute('probe-validation', fn (Request $request) => $request->validate([
            'email' => ['required', 'email', Rule::unique('probe_accounts', 'email')],
            'password' => ['required', 'string', 'min:8', 'max:64'],
            'quantity' => ['integer', 'min:1', 'max:99'],
            'role' => ['in:customer,admin'],
            'address.city' => ['required'],
        ]), 'post');
    });

    afterEach(fn () => Schema::dropIfExists('probe_accounts'));

    it('answers 422 validation_failed with one item per failed rule', function () {
        $this->postJson('/v1/probe-validation', [
            'email' => 'taken@example.com',
            'password' => 'short',
            'quantity' => 100,
            'role' => 'owner',
            'address' => ['city' => ''],
        ])
            ->assertUnprocessable()
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonPath('type', '/problems/validation_failed')
            ->assertJsonPath('title', 'Some fields are invalid')
            ->assertJsonPath('code', 'validation_failed')
            ->assertJsonPath('detail', '5 fields are invalid')
            ->assertJsonPath('errors', [
                ['field' => 'email', 'code' => 'already_taken', 'message' => 'The email has already been taken.'],
                ['field' => 'password', 'code' => 'too_short', 'message' => 'The password field must be at least 8 characters.'],
                ['field' => 'quantity', 'code' => 'out_of_range', 'message' => 'The quantity field must not be greater than 99.'],
                ['field' => 'role', 'code' => 'invalid_value', 'message' => 'The selected role is invalid.'],
                ['field' => 'address.city', 'code' => 'required', 'message' => 'The address.city field is required.'],
            ]);
    });

    it('names the other contract codes', function () {
        $this->postJson('/v1/probe-validation', ['email' => 'not-an-email', 'password' => str_repeat('x', 65), 'address' => ['city' => 'Huế']])
            ->assertUnprocessable()
            ->assertJsonPath('detail', '2 fields are invalid')
            ->assertJsonPath('errors.0.code', 'invalid_email')
            ->assertJsonPath('errors.1.code', 'too_long');
    });

    it('accepts valid input', function () {
        $this->postJson('/v1/probe-validation', ['email' => 'new@example.com', 'password' => 'long-enough', 'address' => ['city' => 'Huế']])
            ->assertOk();
    });
});

it('gives errors made with ValidationException::withMessages a generic code', function () {
    addProbeRoute('probe-messages', fn () => throw ValidationException::withMessages(['email' => 'Something about the email']));

    $this->getJson('/v1/probe-messages')
        ->assertUnprocessable()
        ->assertJsonPath('errors', [['field' => 'email', 'code' => 'invalid_value', 'message' => 'Something about the email']]);
});

describe('internal errors', function () {
    beforeEach(function () {
        addProbeRoute('probe-crash', fn () => throw new RuntimeException('SQLSTATE secret at /var/www/app.php'));
    });

    it('answers 500 internal_error with a trace id and no details', function () {
        config(['app.debug' => false]);
        Log::spy();

        $problemResponse = $this->getJson('/v1/probe-crash')
            ->assertInternalServerError()
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonPath('code', 'internal_error')
            ->assertJsonPath('title', 'Something went wrong')
            ->assertJsonMissingPath('detail');

        expect($problemResponse->json('trace_id'))->toMatch('/^[0-9a-f]{32}$/')
            ->and($problemResponse->getContent())->not->toContain('SQLSTATE')
            ->and($problemResponse->getContent())->not->toContain('/var/www');
    });

    it('logs the error with the same trace id', function () {
        config(['app.debug' => false]);
        $loggedTraceId = null;
        Log::listen(function ($logEntry) use (&$loggedTraceId): void {
            $loggedTraceId ??= Context::get('trace_id');
        });

        $problemResponse = $this->getJson('/v1/probe-crash');

        expect($loggedTraceId)->toBe($problemResponse->json('trace_id'));
    });

    it('shows the cause only when debugging', function () {
        config(['app.debug' => true]);

        $this->getJson('/v1/probe-crash')
            ->assertInternalServerError()
            ->assertJsonPath('detail', 'RuntimeException: SQLSTATE secret at /var/www/app.php');
    });
});
