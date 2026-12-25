<?php

use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Modules\UserAccount\Database\Factories\UserAccountFactory;
use Modules\UserAccount\Http\AdminSessionCookie;
use Modules\UserAccount\Models\AdminChange;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\AdminChangeLog;
use Modules\UserAccount\Services\Base32Text;
use Modules\UserAccount\Services\SetupCodeIssuer;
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

/** The next requests come from this address. */
function useAddress(string $ipAddress): void
{
    test()->withServerVariables(['REMOTE_ADDR' => $ipAddress]);
}

/** As if this admin had signed in to the admin area from the address of useAddress(). */
function rememberSignIn(UserAccount $adminAccount): void
{
    readSessionCookie(signInAdmin($adminAccount->email));
    app(AdminChangeLog::class)->recordSignIn('signed_in', $adminAccount);
}

/** Makes a setup code for this admin and starts the setup with it. */
function startSecondStepSetup(string $cookieText, UserAccount $adminAccount): TestResponse
{
    [$setupCode] = app(SetupCodeIssuer::class)->issue($adminAccount);

    return callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup', ['setup_code' => $setupCode]);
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

/** From now on, requests come from the admin app, where this admin is signed in. */
function useAdminSession(?UserAccount $adminAccount = null): UserAccount
{
    $adminAccount ??= UserAccount::factory()->asAdmin()->create();
    $plainSecret = Str::random(40);
    $adminSession = new AdminSession;
    $adminSession->tokenable()->associate($adminAccount);
    $adminSession->forceFill([
        'name' => AdminSession::TOKEN_NAME, 'token' => hash('sha256', $plainSecret),
        'abilities' => [AdminSession::COMPLETE_ABILITY], 'created_at' => now(), 'password_confirmed_at' => now(),
    ])->extendTime();

    test()->withHeader('Origin', ADMIN_APP_ORIGIN)->withCredentials()
        ->withUnencryptedCookie(AdminSessionCookie::COOKIE_NAME, "{$adminSession->id}|{$plainSecret}");

    return $adminAccount;
}

/** From now on, requests carry no session of the admin area. */
function dropAdminSession(): void
{
    test()->withUnencryptedCookie(AdminSessionCookie::COOKIE_NAME, '');
    app('auth')->forgetGuards();
}

/** The admin area answers visitors, customers and even the shop's token of an admin with 401. */
function expectAdminsOnly(string $httpMethod, string $urlPath, ?UserAccount $customerAccount = null): void
{
    dropAdminSession();
    $customerAccount ??= UserAccount::factory()->create();
    $tokenItems = [null, $customerAccount->createToken('web')->plainTextToken, UserAccount::factory()->asAdmin()->create()->createToken('web')->plainTextToken];

    foreach ($tokenItems as $plainToken) {
        app('auth')->forgetGuards();
        test()->json($httpMethod, $urlPath, [], $plainToken === null ? [] : ['Authorization' => "Bearer {$plainToken}"])
            ->assertUnauthorized()->assertJsonPath('code', 'unauthenticated');
    }

    // Losing the role ends the access of a running session at once.
    useAdminSession($customerAccount);
    test()->json($httpMethod, $urlPath)->assertForbidden()->assertJsonPath('code', 'forbidden');
}
