<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Testing\TestResponse;
use Modules\UserAccount\Database\Factories\UserAccountFactory;
use Modules\UserAccount\Enums\RoleCode;
use Modules\UserAccount\Http\AdminSessionCookie;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

const ADMIN_APP_ORIGIN = 'http://localhost:5174';

beforeEach(function () {
    $this->withHeaders(['Accept-Language' => 'en', 'Origin' => ADMIN_APP_ORIGIN]);
    $this->adminAccount = UserAccount::factory()->asAdmin()->create(['email' => 'boss@example.com', 'username' => 'boss']);
});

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

describe('POST /v1/admin/session', function () {
    it('signs an admin in with a cookie that scripts cannot read', function () {
        $this->freezeSecond();
        $signInResponse = signInAdmin()
            ->assertCreated()
            ->assertJsonPath('user.email', 'boss@example.com')
            ->assertJsonPath('expires_at', now()->addMinutes(30)->utc()->format('Y-m-d\TH:i:s\Z'))
            ->assertJsonPath('latest_end_at', now()->addHours(12)->utc()->format('Y-m-d\TH:i:s\Z'));
        $sessionCookie = $signInResponse->getCookie(AdminSessionCookie::COOKIE_NAME, false);

        expect($sessionCookie->isHttpOnly())->toBeTrue()
            ->and($sessionCookie->isSecure())->toBeTrue()
            ->and($sessionCookie->getSameSite())->toBe('strict')
            ->and($sessionCookie->getPath())->toBe('/v1/admin')
            ->and($sessionCookie->getDomain())->toBeNull()
            ->and($signInResponse->getContent())->not->toContain(explode('|', $sessionCookie->getValue())[1]);

        callWithCookie($sessionCookie->getValue(), 'GET', '/v1/admin/session')->assertOk()->assertJsonPath('user.email', 'boss@example.com');
        callWithCookie($sessionCookie->getValue(), 'GET', '/v1/admin/products')->assertOk();
    });

    it('stores the session so that the other backends can use it', function () {
        [$tokenId, $plainSecret] = explode('|', readSessionCookie(signInAdmin()), 2);
        $tokenRow = DB::table('personal_access_tokens')->where('id', $tokenId)->sole();

        expect($tokenRow->name)->toBe('admin')
            ->and($tokenRow->abilities)->toBe('["admin"]')
            ->and($tokenRow->token)->toBe(hash('sha256', $plainSecret))
            ->and($tokenRow->expires_at)->not->toBeNull();
    });

    it('gives customers, wrong passwords and unknown accounts the same answer', function () {
        UserAccount::factory()->create(['email' => 'customer@example.com']);
        $wrongPasswordJson = signInAdmin(plainPassword: 'wrong-password')->assertUnauthorized()->assertJsonPath('code', 'invalid_credentials')->json();

        expect(signInAdmin('customer@example.com')->assertUnauthorized()->json())->toBe($wrongPasswordJson)
            ->and(signInAdmin('nobody@example.com')->assertUnauthorized()->json())->toBe($wrongPasswordJson);
        $this->assertDatabaseCount('personal_access_tokens', 0);
    });

    it('answers in the request language', function () {
        $this->withHeader('Accept-Language', 'vi');

        signInAdmin(plainPassword: 'wrong-password')->assertJsonPath('title', 'Sai tên đăng nhập, email hoặc mật khẩu');
    });

    it('limits failures from one address', function () {
        foreach (range(1, 5) as $attemptNumber) {
            signInAdmin(plainPassword: 'wrong-password')->assertUnauthorized();
        }

        signInAdmin('BOSS')->assertTooManyRequests()->assertHeader('Retry-After');
    });

    it('limits failures of one account from many addresses', function () {
        config(['admin.login_failure_limit' => 3]);

        foreach (range(1, 3) as $addressNumber) {
            $this->withServerVariables(['REMOTE_ADDR' => "10.0.0.{$addressNumber}"]);
            signInAdmin(plainPassword: 'wrong-password')->assertUnauthorized();
        }

        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.4']);
        signInAdmin()->assertTooManyRequests()->assertJsonPath('code', 'rate_limited');
    });

    it('refuses other pages', function (?string $pageOrigin) {
        $pageOrigin === null ? $this->withoutHeader('Origin') : $this->withHeader('Origin', $pageOrigin);

        signInAdmin()->assertForbidden();
        $this->assertDatabaseCount('personal_access_tokens', 0);
    })->with(['the shop' => ['http://localhost:5173'], 'another site' => ['https://evil.example'], 'none' => [null]]);

    it('removes sessions that have ended, and no others', function () {
        $shopToken = $this->adminAccount->createToken('web')->accessToken;
        readSessionCookie(signInAdmin());
        $this->travel(20)->minutes();
        readSessionCookie(signInAdmin());
        $this->travel(11)->minutes();
        readSessionCookie(signInAdmin());

        expect(DB::table('personal_access_tokens')->where('name', 'admin')->count())->toBe(2);
        $this->assertModelExists($shopToken);
    });
});

describe('the session', function () {
    beforeEach(function () {
        $this->freezeSecond();
        $this->cookieText = readSessionCookie(signInAdmin());
    });

    it('ends 30 minutes after the last request', function () {
        $this->travel(29)->minutes();
        callWithCookie($this->cookieText, 'GET', '/v1/admin/products')->assertOk();
        $this->travel(29)->minutes();
        callWithCookie($this->cookieText, 'GET', '/v1/admin/products')->assertOk();
        $this->travel(30)->minutes();
        callWithCookie($this->cookieText, 'GET', '/v1/admin/products')->assertUnauthorized()->assertJsonPath('code', 'unauthenticated');
    });

    it('ends 12 hours after signing in, however active', function () {
        foreach (range(1, 35) as $requestNumber) {
            $this->travel(20)->minutes();
            callWithCookie($this->cookieText, 'GET', '/v1/admin/session')->assertOk();
        }

        $this->travel(20)->minutes();
        callWithCookie($this->cookieText, 'GET', '/v1/admin/session')->assertUnauthorized();
    });

    it('ends at sign-out, and only this one', function () {
        $otherCookie = readSessionCookie(signInAdmin());
        $expiredCookie = callWithCookie($this->cookieText, 'DELETE', '/v1/admin/session')
            ->assertNoContent()
            ->getCookie(AdminSessionCookie::COOKIE_NAME, false);

        expect($expiredCookie->getExpiresTime())->toBeLessThan(time())->and($expiredCookie->getPath())->toBe('/v1/admin');
        callWithCookie($this->cookieText, 'GET', '/v1/admin/session')->assertUnauthorized();
        callWithCookie($otherCookie, 'GET', '/v1/admin/session')->assertOk();
    });

    it('stops working in the admin area when the role is removed', function () {
        $this->adminAccount->accountRoles()->detach();

        callWithCookie($this->cookieText, 'GET', '/v1/admin/products')->assertForbidden()->assertJsonPath('code', 'forbidden');
    });

    it('changes nothing for a request from another page', function (?string $pageOrigin) {
        $pageOrigin === null ? $this->withoutHeader('Origin') : $this->withHeader('Origin', $pageOrigin);

        callWithCookie($this->cookieText, 'POST', '/v1/admin/categories', ['slug' => 'forged', 'name' => ['vi' => 'Giả']])->assertForbidden();
        $this->assertDatabaseCount('categories', 0);
    })->with(['the shop' => ['http://localhost:5173'], 'another site' => ['https://evil.example'], 'none' => [null]]);

    it('lets the admin app change things', function () {
        callWithCookie($this->cookieText, 'POST', '/v1/admin/categories', ['slug' => 'real', 'name' => ['vi' => 'Thật']])->assertCreated();
    });

    it('is not a bearer token', function (string $requestPath) {
        $this->app['auth']->forgetGuards();

        $this->getJson($requestPath, ['Authorization' => "Bearer {$this->cookieText}"])->assertUnauthorized();
    })->with(['/v1/me', '/v1/admin/products']);

    it('ignores a cookie that is not a session', function (string $wrongCookie) {
        Exceptions::fake();

        callWithCookie($wrongCookie, 'GET', '/v1/admin/session')->assertUnauthorized();
        Exceptions::assertNothingReported();
    })->with(['', 'x', '1|wrong', '|', 'abc|def', '99999999999999999999|a', '-1|a']);

    it('does not take a shop token from the cookie', function () {
        $shopToken = $this->adminAccount->createToken('web')->plainTextToken;

        callWithCookie($shopToken, 'GET', '/v1/admin/products')->assertUnauthorized();
    });

    it('needs the cookie to show or end a session', function () {
        $shopToken = $this->adminAccount->createToken('web')->plainTextToken;
        $this->app['auth']->forgetGuards();

        $this->getJson('/v1/admin/session', ['Authorization' => "Bearer {$shopToken}"])->assertUnauthorized();
        $this->deleteJson('/v1/admin/session', [], ['Authorization' => "Bearer {$shopToken}"])->assertUnauthorized();
    });
});

it('refuses customers and visitors in the admin area', function () {
    $this->getJson('/v1/admin/products')->assertUnauthorized();
    $this->actingAs(UserAccount::factory()->withRoles(RoleCode::Customer)->create(), 'sanctum')->getJson('/v1/admin/products')->assertForbidden();
});

it('allows cookies for the admin app and the admin area only', function (string $pageOrigin, string $requestPath, bool $isAllowed) {
    $preflightResponse = $this->withHeaders(['Origin' => $pageOrigin, 'Access-Control-Request-Method' => 'POST'])->options($requestPath);

    expect($preflightResponse->headers->get('Access-Control-Allow-Origin'))->toBe($pageOrigin)
        ->and($preflightResponse->headers->get('Access-Control-Allow-Credentials'))->toBe($isAllowed ? 'true' : null);
})->with([
    'admin app, admin area' => [ADMIN_APP_ORIGIN, '/v1/admin/products', true],
    'admin app, shop' => [ADMIN_APP_ORIGIN, '/v1/products', false],
    'shop, admin area' => ['http://localhost:5173', '/v1/admin/products', false],
]);
