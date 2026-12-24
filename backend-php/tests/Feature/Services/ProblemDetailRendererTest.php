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
use Illuminate\Validation\Rules\Password;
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

it('answers a body that is not JSON with 400 bad_request', function (array $fieldItems, string $contentType, string $bodyText) {
    addProbeRoute('probe-json', fn (Request $request) => $request->all(), 'post');

    $this->call('POST', '/v1/probe-json', $fieldItems, [], [], ['CONTENT_TYPE' => $contentType, 'HTTP_ACCEPT_LANGUAGE' => 'en'], $bodyText)
        ->assertBadRequest()
        ->assertJsonPath('code', 'bad_request')
        ->assertJsonPath('detail', 'Send the request body as JSON, with Content-Type: application/json.');
})->with([
    'form with invalid UTF-8' => [['name' => "\xFF"], 'application/x-www-form-urlencoded', 'name=%FF'],
    'multipart form' => [['name' => 'An'], 'multipart/form-data', ''],
    'plain text' => [[], 'text/plain', 'name'],
]);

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

it('names the limit that a rule with two limits missed', function (string $fieldRule, mixed $fieldValue, string $expectedCode) {
    addProbeRoute('probe-limits', fn (Request $request) => $request->validate(['probe_field' => explode('|', $fieldRule)]), 'post');

    $this->postJson('/v1/probe-limits', ['probe_field' => $fieldValue])
        ->assertUnprocessable()
        ->assertJsonCount(1, 'errors')
        ->assertJsonPath('errors.0.code', $expectedCode);
})->with([
    'between, short text' => ['string|between:3,5', 'Hu', 'too_short'],
    'between, long text' => ['string|between:3,5', 'Hà Nội', 'too_long'],
    'between, few items' => ['array|between:2,3', [1], 'too_short'],
    'between, many items' => ['array|between:2,3', [1, 2, 3, 4], 'too_long'],
    'between, number' => ['integer|between:3,5', 2, 'out_of_range'],
    'size, short text' => ['string|size:6', '12', 'too_short'],
    'size, long text' => ['string|size:6', '1234567', 'too_long'],
    'digits_between, few digits' => ['digits_between:3,5', '12', 'too_short'],
    'digits_between, many digits' => ['digits_between:3,5', '123456', 'too_long'],
    'digits_between, not digits' => ['digits_between:3,5', 'abcd', 'invalid_format'],
]);

it('keeps codes and messages together when a rule object gives several messages', function () {
    addProbeRoute('probe-password', fn (Request $request) => $request->validate([
        'password' => ['string', Password::min(8)->letters()->numbers(), 'regex:/^A/'],
    ]), 'post');

    $this->postJson('/v1/probe-password', ['password' => '!!!'])
        ->assertUnprocessable()
        ->assertJsonPath('errors', [
            ['field' => 'password', 'code' => 'too_short', 'message' => 'The password field must be at least 8 characters.'],
            ['field' => 'password', 'code' => 'invalid_format', 'message' => 'The password field must contain at least one letter.'],
            ['field' => 'password', 'code' => 'invalid_format', 'message' => 'The password field must contain at least one number.'],
            ['field' => 'password', 'code' => 'invalid_format', 'message' => 'The password field format is invalid.'],
        ]);
    $this->postJson('/v1/probe-password', ['password' => 'A-long-enough'])
        ->assertJsonPath('errors', [
            ['field' => 'password', 'code' => 'invalid_format', 'message' => 'The password field must contain at least one number.'],
        ]);
});

it('answers every conditional required rule with required', function (string $fieldRule) {
    Route::middleware('api')->post('/v1/probe-rule', fn (Request $request) => $request->validate(['probe_field' => [$fieldRule]]));

    $this->postJson('/v1/probe-rule', ['other_field' => 1])
        ->assertUnprocessable()
        ->assertJsonPath('errors.0.code', 'required');
})->with([
    'required_if' => ['required_if:other_field,1'],
    'required_unless' => ['required_unless:other_field,2'],
    'required_with' => ['required_with:other_field'],
    'required_with_all' => ['required_with_all:other_field'],
    'required_without' => ['required_without:missing_field'],
    'required_without_all' => ['required_without_all:missing_field'],
]);

it('gives a closure rule a generic code', function () {
    $closureRule = function (string $attributeName, mixed $fieldValue, Closure $failCallback): void {
        $failCallback('No.');
    };
    Route::middleware('api')->post('/v1/probe-rule', fn (Request $request) => $request->validate(['probe_field' => [$closureRule]]));

    $this->postJson('/v1/probe-rule', ['probe_field' => 'text'])
        ->assertUnprocessable()
        ->assertJsonPath('errors.0.code', 'invalid_value');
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

    it('logs an aborted 5xx request, as its answer names a trace id', function () {
        Log::spy();
        addProbeRoute('probe-abort', fn () => abort(502, 'Payment provider is down'));

        expect($this->getJson('/v1/probe-abort')->assertInternalServerError()->json('trace_id'))->toMatch('/^[0-9a-f]{32}$/');
        Log::shouldHaveReceived('error')->once()->withArgs(fn (string $logMessage) => $logMessage === 'Payment provider is down');
    });

    it('does not log expected HTTP errors', function (int $statusCode) {
        Log::spy();
        addProbeRoute('probe-abort', fn () => abort($statusCode));

        $this->getJson('/v1/probe-abort')->assertStatus($statusCode);
        Log::shouldNotHaveReceived('error');
    })->with([404, 409, 503]);

    it('still answers when the debug text is not UTF-8', function () {
        config(['app.debug' => true]);
        addProbeRoute('probe-binary', fn () => throw new RuntimeException("bad \xFF bytes"));

        $this->getJson('/v1/probe-binary')->assertInternalServerError()->assertJsonPath('code', 'internal_error');
    });

    it('shows the cause only when debugging', function () {
        config(['app.debug' => true]);

        $this->getJson('/v1/probe-crash')
            ->assertInternalServerError()
            ->assertJsonPath('detail', 'RuntimeException: SQLSTATE secret at /var/www/app.php');
    });
});
