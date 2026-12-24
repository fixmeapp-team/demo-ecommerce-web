<?php

use Illuminate\Testing\TestResponse;
use Modules\UserAccount\Database\Factories\UserAccountFactory;
use Modules\UserAccount\Http\AdminSessionCookie;
use Modules\UserAccount\Models\AdminChange;
use Modules\UserAccount\Services\Base32Text;
use Modules\UserAccount\Services\TimeCodeCalculator;
use Tests\TestCase;

// The address of the admin app: the only page that may use the session cookie.
const ADMIN_APP_ORIGIN = 'http://localhost:5174';

/*
| Feature tests boot the Laravel application. They live in tests/Feature for
| app-wide behaviour and in modules/<Module>/Tests/Feature for each business module.
*/
pest()->extend(TestCase::class)
    ->in('Feature', '../modules/*/Tests/Feature');

function signInAdmin(string $loginText = 'boss@example.com', string $plainPassword = UserAccountFactory::DEFAULT_PASSWORD): TestResponse
{
    return test()->postJson('/v1/admin/session', ['login' => $loginText, 'password' => $plainPassword]);
}

/** Sends a request with this session cookie, as a browser would. */
function callWithCookie(string $cookieText, string $httpMethod, string $requestPath, array $bodyMap = []): TestResponse
{
    app('auth')->forgetGuards();

    return test()->withCredentials()->withUnencryptedCookie(AdminSessionCookie::COOKIE_NAME, $cookieText)->json($httpMethod, $requestPath, $bodyMap);
}

function readSessionCookie(TestResponse $signInResponse): string
{
    return (string) $signInResponse->assertCreated()->getCookie(AdminSessionCookie::COOKIE_NAME, false)?->getValue();
}

/** The code that an authenticator app with this secret shows now, or some steps from now. */
function makeTimeCode(string $secretText, int $stepOffset = 0): string
{
    $codeCalculator = new TimeCodeCalculator;

    return $codeCalculator->calculate(Base32Text::decode($secretText), $codeCalculator->getCurrentStep() + $stepOffset);
}

/** The newest record of an admin change: its action and what changed. */
function readLastChange(): array
{
    $adminChange = AdminChange::query()->latest('id')->firstOrFail();

    return [$adminChange->action, $adminChange->changed_fields];
}
