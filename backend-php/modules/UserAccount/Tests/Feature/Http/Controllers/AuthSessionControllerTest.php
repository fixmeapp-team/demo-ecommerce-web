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
        'name' => 'Nguyễn Văn An',
        'email' => 'an.nguyen@example.com',
        'password' => 'correct-horse-battery',
        'phone' => '+84901234567',
        ...$overrideMap,
    ];
}

describe('POST /v1/auth/register', function () {
    it('creates a customer and signs them in', function () {
        $responseJson = $this->postJson('/v1/auth/register', makeRegisterBody(['email' => 'An.Nguyen@Example.com']))
            ->assertCreated()
            ->assertJsonPath('token_type', 'bearer')
            ->assertJsonPath('user.name', 'Nguyễn Văn An')
            ->assertJsonPath('user.email', 'an.nguyen@example.com')
            ->assertJsonPath('user.phone', '+84901234567')
            ->assertJsonPath('user.role', 'customer')
            ->assertJsonMissingPath('user.password')
            ->json();

        expect($responseJson['user']['created_at'])->toMatch('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/');

        $this->getJson('/v1/me', ['Authorization' => "Bearer {$responseJson['access_token']}"])
            ->assertOk()
            ->assertJsonPath('id', $responseJson['user']['id']);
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
        'no name' => [['name' => null], 'name', 'required'],
        'blank name' => [['name' => '  '], 'name', 'required'],
        'long name' => [['name' => str_repeat('n', 101)], 'name', 'too_long'],
        'no email' => [['email' => null], 'email', 'required'],
        'invalid email' => [['email' => 'an.nguyen'], 'email', 'invalid_email'],
        'email of another type' => [['email' => ['a@example.com']], 'email', 'invalid_type'],
        'password of 7 characters' => [['password' => '1234567'], 'password', 'too_short'],
        'password of 73 bytes' => [['password' => str_repeat('p', 73)], 'password', 'too_long'],
        'password of 25 three-byte letters' => [['password' => str_repeat('ậ', 25)], 'password', 'too_long'],
        'password with a NUL character' => [['password' => "12345678\0"], 'password', 'invalid_format'],
        'local phone' => [['phone' => '0901234567'], 'phone', 'invalid_phone'],
        'phone as a number' => [['phone' => 84901234567], 'phone', 'invalid_type'],
    ]);

    it('refuses an email that is already registered, whatever its case', function () {
        UserAccount::factory()->create(['email' => 'a@example.com']);

        $this->postJson('/v1/auth/register', makeRegisterBody(['email' => 'A@Example.com']))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'email')
            ->assertJsonPath('errors.0.code', 'already_taken');
    });

    it('never creates an admin', function () {
        $this->postJson('/v1/auth/register', makeRegisterBody(['role' => 'admin']))
            ->assertCreated()
            ->assertJsonPath('user.role', 'customer');

        expect(UserAccount::query()->sole()->role)->toBe(RoleCode::Customer);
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
    it('signs customers and admins in, whatever the case of the email', function (RoleCode $roleCode) {
        UserAccount::factory()->create(['email' => 'user@example.com', 'role' => $roleCode]);

        $accessToken = $this->postJson('/v1/auth/login', ['email' => 'User@Example.com', 'password' => UserAccountFactory::DEFAULT_PASSWORD])
            ->assertOk()
            ->assertJsonPath('user.role', $roleCode->value)
            ->json('access_token');

        $this->getJson('/v1/me', ['Authorization' => "Bearer {$accessToken}"])->assertOk();
    })->with(RoleCode::cases());

    it('gives the same answer for a wrong password and an unknown email', function () {
        UserAccount::factory()->create(['email' => 'user@example.com']);

        $wrongPasswordJson = $this->postJson('/v1/auth/login', ['email' => 'user@example.com', 'password' => 'wrong-password'])
            ->assertUnauthorized()
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonPath('code', 'invalid_credentials')
            ->assertJsonPath('title', 'Wrong email or password')
            ->json();

        $unknownEmailJson = $this->postJson('/v1/auth/login', ['email' => 'nobody@example.com', 'password' => 'wrong-password'])
            ->assertUnauthorized()
            ->json();

        expect($unknownEmailJson)->toBe($wrongPasswordJson);
        $this->assertDatabaseCount('personal_access_tokens', 0);
    });

    it('answers a wrong login in the request language', function () {
        $this->postJson('/v1/auth/login', ['email' => 'nobody@example.com', 'password' => 'wrong'], ['Accept-Language' => 'vi'])
            ->assertJsonPath('title', 'Sai email hoặc mật khẩu');
    });

    it('requires an email and a password', function () {
        $this->postJson('/v1/auth/login')
            ->assertUnprocessable()
            ->assertJsonPath('errors.*.field', ['email', 'password'])
            ->assertJsonPath('errors.*.code', ['required', 'required']);
    });

    it('refuses the sixth attempt after five failures, for that email only', function () {
        $wrongBody = ['email' => 'user@example.com', 'password' => 'wrong-password'];

        foreach (range(1, 5) as $attemptNumber) {
            $this->postJson('/v1/auth/login', $wrongBody)->assertUnauthorized();
        }

        $this->postJson('/v1/auth/login', ['email' => 'USER@example.com', 'password' => 'wrong-password'])
            ->assertTooManyRequests()
            ->assertHeader('Retry-After')
            ->assertJsonPath('code', 'rate_limited');
        $this->postJson('/v1/auth/login', ['email' => 'other@example.com', 'password' => 'wrong-password'])->assertUnauthorized();
    });

    it('needs the exact email, although MySQL ignores accents', function () {
        UserAccount::factory()->create(['email' => 'admin@example.com']);

        $this->postJson('/v1/auth/login', ['email' => 'ádmin@example.com', 'password' => UserAccountFactory::DEFAULT_PASSWORD])
            ->assertUnauthorized()
            ->assertJsonPath('code', 'invalid_credentials');
    });

    it('uses every character of the longest password', function () {
        $longestPassword = str_repeat('ậ', 24);
        $this->postJson('/v1/auth/register', makeRegisterBody(['password' => $longestPassword]))->assertCreated();

        $this->postJson('/v1/auth/login', ['email' => 'an.nguyen@example.com', 'password' => $longestPassword])->assertOk();
        $this->postJson('/v1/auth/login', ['email' => 'an.nguyen@example.com', 'password' => "{$longestPassword}x"])->assertUnauthorized();
    });

    it('does not count successful sign-ins', function () {
        UserAccount::factory()->create(['email' => 'user@example.com']);

        foreach (range(1, 7) as $attemptNumber) {
            $this->postJson('/v1/auth/login', ['email' => 'user@example.com', 'password' => UserAccountFactory::DEFAULT_PASSWORD])->assertOk();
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
