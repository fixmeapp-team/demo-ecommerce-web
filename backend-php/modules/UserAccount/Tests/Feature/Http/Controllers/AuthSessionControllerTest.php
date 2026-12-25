<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\UserAccount\Database\Factories\UserAccountFactory;
use Modules\UserAccount\Enums\RoleCode;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

beforeEach(fn () => $this->withHeader('Accept-Language', 'en'));

function makeRegisterBody(array $overrideMap = []): array
{
    return [
        'username' => 'an.nguyen',
        'first_name' => 'An',
        'middle_name' => 'Văn',
        'last_name' => 'Nguyễn',
        'email' => 'an.nguyen@example.com',
        'password' => 'correct-horse-battery',
        'phone' => '+84901234567',
        'phone_country_code' => 'VN',
        ...$overrideMap,
    ];
}

describe('POST /v1/auth/register', function () {
    it('creates a customer and signs them in', function () {
        $responseJson = $this->postJson('/v1/auth/register', makeRegisterBody(['email' => 'An.Nguyen@Example.com', 'username' => 'An.Nguyen']))
            ->assertCreated()
            ->assertJsonPath('token_type', 'bearer')
            ->assertJsonPath('user.username', 'an.nguyen')
            ->assertJsonPath('user.first_name', 'An')
            ->assertJsonPath('user.middle_name', 'Văn')
            ->assertJsonPath('user.last_name', 'Nguyễn')
            ->assertJsonPath('user.email', 'an.nguyen@example.com')
            ->assertJsonPath('user.phone', '+84901234567')
            ->assertJsonPath('user.phone_country_code', 'VN')
            ->assertJsonPath('user.roles', ['customer'])
            ->assertJsonMissingPath('user.password')
            ->json();

        expect($responseJson['user']['created_at'])->toMatch('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/');

        $this->getJson('/v1/me', ['Authorization' => "Bearer {$responseJson['access_token']}"])
            ->assertOk()
            ->assertJsonPath('id', $responseJson['user']['id']);
    });

    it('needs no username, middle name or phone number', function () {
        $optionalFieldMap = array_fill_keys(['username', 'middle_name', 'phone', 'phone_country_code'], null);

        foreach (['a@example.com', 'b@example.com'] as $emailAddress) {
            $this->postJson('/v1/auth/register', array_diff_key(makeRegisterBody(['email' => $emailAddress]), $optionalFieldMap))
                ->assertCreated()
                ->assertJsonPath('user.username', null)
                ->assertJsonPath('user.middle_name', null)
                ->assertJsonPath('user.phone', null)
                ->assertJsonPath('user.phone_country_code', null);
        }
    });

    it('stores the token and password so that the other backends can read them', function () {
        $responseJson = $this->postJson('/v1/auth/register', makeRegisterBody())->assertCreated()->json();
        [$tokenId, $plainToken] = explode('|', $responseJson['access_token'], 2);
        $tokenRow = DB::table('personal_access_tokens')->where('id', $tokenId)->sole();

        expect($tokenRow->tokenable_type)->toBe('user')
            ->and($tokenRow->tokenable_id)->toBe($responseJson['user']['id'])
            ->and($tokenRow->token)->toBe(hash('sha256', $plainToken))
            ->and($tokenRow->abilities)->toBe('["*"]')
            ->and($tokenRow->expires_at)->toBeNull()
            ->and(DB::table('users')->value('password'))->toStartWith('$2y$')
            // UUID v7: the version digit is the first of the third group.
            ->and($responseJson['user']['id'])->toMatch('/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-/');
    });

    it('names each wrong field', function (array $overrideMap, string $fieldPath, string $errorCode) {
        $this->postJson('/v1/auth/register', makeRegisterBody($overrideMap))
            ->assertUnprocessable()
            ->assertJsonPath('code', 'validation_failed')
            ->assertJsonCount(1, 'errors')
            ->assertJsonPath('errors.0.field', $fieldPath)
            ->assertJsonPath('errors.0.code', $errorCode);

        $this->assertDatabaseCount('users', 0);
    })->with([
        'no first name' => [['first_name' => null], 'first_name', 'required'],
        'blank last name' => [['last_name' => '  '], 'last_name', 'required'],
        'first name of 256 characters' => [['first_name' => str_repeat('n', 256)], 'first_name', 'too_long'],
        'middle name of 256 characters' => [['middle_name' => str_repeat('n', 256)], 'middle_name', 'too_long'],
        'last name of 256 characters' => [['last_name' => str_repeat('n', 256)], 'last_name', 'too_long'],
        'username that looks like an email' => [['username' => 'an@example.com'], 'username', 'invalid_format'],
        'username with an accent' => [['username' => 'ân'], 'username', 'invalid_format'],
        'username of 256 characters' => [['username' => str_repeat('u', 256)], 'username', 'too_long'],
        'no email' => [['email' => null], 'email', 'required'],
        'invalid email' => [['email' => 'an.nguyen'], 'email', 'invalid_email'],
        'email of another type' => [['email' => ['a@example.com']], 'email', 'invalid_type'],
        'password of 7 characters' => [['password' => '1234567'], 'password', 'too_short'],
        'password of 73 bytes' => [['password' => str_repeat('p', 73)], 'password', 'too_long'],
        'password of 25 three-byte letters' => [['password' => str_repeat('ậ', 25)], 'password', 'too_long'],
        'password with a NUL character' => [['password' => "12345678\0"], 'password', 'invalid_format'],
        'local phone' => [['phone' => '0901234567'], 'phone', 'invalid_phone'],
        'phone as a number' => [['phone' => 84901234567], 'phone', 'invalid_type'],
        'phone without its country' => [['phone_country_code' => null], 'phone_country_code', 'required'],
        'country without a phone' => [['phone' => null], 'phone', 'required'],
        'dialing code as the country' => [['phone_country_code' => '+84'], 'phone_country_code', 'invalid_format'],
        'lowercase country' => [['phone_country_code' => 'vn'], 'phone_country_code', 'invalid_format'],
    ]);

    it('refuses an email that is already registered, whatever its case', function () {
        UserAccount::factory()->create(['email' => 'a@example.com']);

        $this->postJson('/v1/auth/register', makeRegisterBody(['email' => 'A@Example.com']))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'email')
            ->assertJsonPath('errors.0.code', 'already_taken');
    });

    it('refuses a username that is already taken, whatever its case', function () {
        UserAccount::factory()->create(['username' => 'an.nguyen']);

        $this->postJson('/v1/auth/register', makeRegisterBody(['username' => 'AN.Nguyen']))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'username')
            ->assertJsonPath('errors.0.code', 'already_taken');
    });

    it('never creates an admin', function () {
        $this->postJson('/v1/auth/register', makeRegisterBody(['role' => 'admin', 'roles' => ['admin']]))
            ->assertCreated()
            ->assertJsonPath('user.roles', ['customer']);

        expect(UserAccount::query()->sole()->hasRole(RoleCode::Admin))->toBeFalse();
    });

    it('limits sign-ups per IP address', function () {
        config(['auth.rate_limits.register' => 2]);

        $this->postJson('/v1/auth/register')->assertUnprocessable();
        $this->postJson('/v1/auth/register')->assertUnprocessable();
        $this->postJson('/v1/auth/register')
            ->assertTooManyRequests()
            ->assertHeader('Retry-After')
            ->assertJsonPath('code', 'rate_limited');
    });
});

describe('POST /v1/auth/login', function () {
    it('signs in with the email or the username, whatever its case', function (string $loginText) {
        UserAccount::factory()->withRoles(RoleCode::Customer, RoleCode::Admin)->create(['email' => 'user@example.com', 'username' => 'the.user']);

        $accessToken = $this->postJson('/v1/auth/login', ['login' => $loginText, 'password' => UserAccountFactory::DEFAULT_PASSWORD])
            ->assertOk()
            ->assertJsonPath('user.roles', ['admin', 'customer'])
            ->json('access_token');

        $this->getJson('/v1/me', ['Authorization' => "Bearer {$accessToken}"])->assertOk();
    })->with(['User@Example.com', 'The.User']);

    it('gives the same answer for a wrong password and an unknown login', function () {
        UserAccount::factory()->create(['email' => 'user@example.com']);

        $wrongPasswordJson = $this->postJson('/v1/auth/login', ['login' => 'user@example.com', 'password' => 'wrong-password'])
            ->assertUnauthorized()
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonPath('code', 'invalid_credentials')
            ->assertJsonPath('title', 'Wrong username, email or password')
            ->json();

        $unknownLoginJson = $this->postJson('/v1/auth/login', ['login' => 'nobody@example.com', 'password' => 'wrong-password'])
            ->assertUnauthorized()
            ->json();

        expect($unknownLoginJson)->toBe($wrongPasswordJson);
        $this->assertDatabaseCount('personal_access_tokens', 0);
    });

    it('answers a wrong login in the request language', function () {
        $this->postJson('/v1/auth/login', ['login' => 'nobody@example.com', 'password' => 'wrong'], ['Accept-Language' => 'vi'])
            ->assertJsonPath('title', 'Sai tên đăng nhập, email hoặc mật khẩu');
    });

    it('requires a login and a password', function () {
        $this->postJson('/v1/auth/login')
            ->assertUnprocessable()
            ->assertJsonPath('errors.*.field', ['login', 'password'])
            ->assertJsonPath('errors.*.code', ['required', 'required']);
    });

    it('refuses the sixth attempt after five failures, for that account only', function () {
        UserAccount::factory()->create(['email' => 'user@example.com', 'username' => 'the.user']);
        $wrongBody = ['login' => 'user@example.com', 'password' => 'wrong-password'];

        foreach (range(1, 5) as $attemptNumber) {
            $this->postJson('/v1/auth/login', $wrongBody)->assertUnauthorized();
        }

        foreach (['USER@example.com', 'The.User'] as $loginText) {
            $this->postJson('/v1/auth/login', ['login' => $loginText, 'password' => 'wrong-password'])
                ->assertTooManyRequests()
                ->assertHeader('Retry-After')
                ->assertJsonPath('code', 'rate_limited');
        }

        $this->postJson('/v1/auth/login', ['login' => 'other@example.com', 'password' => 'wrong-password'])->assertUnauthorized();
    });

    it('stops guessing the password of an admin from many addresses, without telling', function () {
        config(['admin.login_failure_limit' => 3]);
        UserAccount::factory()->asAdmin()->create(['email' => 'boss@example.com', 'username' => 'boss']);
        UserAccount::factory()->create(['email' => 'user@example.com']);
        $signInFrom = fn (int $addressNumber, string $loginText, string $plainPassword) => $this
            ->withServerVariables(['REMOTE_ADDR' => "10.0.0.{$addressNumber}"])
            ->postJson('/v1/auth/login', ['login' => $loginText, 'password' => $plainPassword]);

        $signInFrom(9, 'boss', UserAccountFactory::DEFAULT_PASSWORD)->assertOk();

        foreach (range(1, 3) as $addressNumber) {
            $signInFrom($addressNumber, 'boss', 'wrong-password')->assertUnauthorized();
            $signInFrom($addressNumber, 'user@example.com', 'wrong-password')->assertUnauthorized();
        }

        $signInFrom(4, 'boss@example.com', UserAccountFactory::DEFAULT_PASSWORD)->assertUnauthorized()->assertJsonPath('code', 'invalid_credentials');
        // Customers are not kept out by somebody else.
        $signInFrom(4, 'user@example.com', UserAccountFactory::DEFAULT_PASSWORD)->assertOk();

        $this->travel(16)->minutes();
        $signInFrom(4, 'boss', UserAccountFactory::DEFAULT_PASSWORD)->assertOk();
    });

    it('lets an admin in from an address of an earlier admin sign-in, whatever others do', function () {
        config(['admin.login_failure_limit' => 1]);
        $adminAccount = UserAccount::factory()->asAdmin()->create(['email' => 'boss@example.com']);
        $rightBody = ['login' => 'boss@example.com', 'password' => UserAccountFactory::DEFAULT_PASSWORD];
        $this->withHeader('Origin', ADMIN_APP_ORIGIN);
        useAddress('10.0.0.1');
        rememberSignIn($adminAccount);
        useAddress('203.0.113.1');
        $this->postJson('/v1/auth/login', ['password' => 'wrong-password'] + $rightBody)->assertUnauthorized();
        $this->postJson('/v1/auth/login', $rightBody)->assertUnauthorized();

        useAddress('10.0.0.1');
        $this->postJson('/v1/auth/login', $rightBody)->assertOk();
    });

    it('needs the exact email, although MySQL ignores accents', function () {
        UserAccount::factory()->create(['email' => 'admin@example.com']);

        $this->postJson('/v1/auth/login', ['login' => 'ádmin@example.com', 'password' => UserAccountFactory::DEFAULT_PASSWORD])
            ->assertUnauthorized()
            ->assertJsonPath('code', 'invalid_credentials');
    });

    it('uses every character of the longest password', function () {
        $longestPassword = str_repeat('ậ', 24);
        $this->postJson('/v1/auth/register', makeRegisterBody(['password' => $longestPassword]))->assertCreated();

        $this->postJson('/v1/auth/login', ['login' => 'an.nguyen@example.com', 'password' => $longestPassword])->assertOk();
        $this->postJson('/v1/auth/login', ['login' => 'an.nguyen@example.com', 'password' => "{$longestPassword}x"])->assertUnauthorized();
    });

    it('does not count successful sign-ins', function () {
        UserAccount::factory()->create(['email' => 'user@example.com']);

        foreach (range(1, 7) as $attemptNumber) {
            $this->postJson('/v1/auth/login', ['login' => 'user@example.com', 'password' => UserAccountFactory::DEFAULT_PASSWORD])->assertOk();
        }
    });
});

describe('POST /v1/auth/logout', function () {
    it('revokes this token only', function () {
        $userAccount = UserAccount::factory()->create();
        $firstToken = $userAccount->createToken('web')->plainTextToken;
        $secondToken = $userAccount->createToken('web')->plainTextToken;

        $this->postJson('/v1/auth/logout', [], ['Authorization' => "Bearer {$firstToken}"])->assertNoContent();

        // The guard remembers the user between the requests of one test.
        $this->app['auth']->forgetGuards();
        $this->getJson('/v1/me', ['Authorization' => "Bearer {$firstToken}"])->assertUnauthorized();
        $this->app['auth']->forgetGuards();
        $this->getJson('/v1/me', ['Authorization' => "Bearer {$secondToken}"])->assertOk();
    });

    it('needs a token', function () {
        $this->postJson('/v1/auth/logout')->assertUnauthorized()->assertJsonPath('code', 'unauthenticated');
    });
});
