<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Modules\UserAccount\Database\Factories\UserAccountFactory;
use Modules\UserAccount\Enums\RoleCode;
use Modules\UserAccount\Models\AdminChange;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Accept-Language', 'en');
    $this->adminAccount = useAdminSession(UserAccount::factory()->asAdmin()->create(['email' => 'boss@example.com', 'first_name' => 'Boss', 'last_name' => 'Boss']));
    $this->customerAccount = UserAccount::factory()->create([
        'email' => 'an@example.com', 'username' => 'an.nguyen', 'first_name' => 'An', 'middle_name' => 'Văn', 'last_name' => 'Nguyễn',
        'phone' => '+84901234567', 'phone_country_code' => 'VN',
    ]);
});

function listUserEmails(string $queryText): array
{
    return test()->getJson("/v1/admin/users?{$queryText}")->assertOk()->json('items.*.email');
}

function changeUser(UserAccount $userAccount, string $stepName, array $bodyMap = []): TestResponse
{
    return test()->json($stepName === 'roles' ? 'PUT' : 'POST', "/v1/admin/users/{$userAccount->id}/{$stepName}", $bodyMap);
}

it('shows a user without anything secret', function () {
    $this->getJson("/v1/admin/users/{$this->customerAccount->id}")->assertOk()->assertExactJson([
        'id' => $this->customerAccount->id, 'username' => 'an.nguyen', 'first_name' => 'An', 'middle_name' => 'Văn', 'last_name' => 'Nguyễn',
        'email' => 'an@example.com', 'phone' => '+84901234567', 'phone_country_code' => 'VN', 'roles' => ['customer'],
        'created_at' => $this->customerAccount->created_at->toIso8601ZuluString(), 'updated_at' => $this->customerAccount->updated_at->toIso8601ZuluString(),
        'blocked_at' => null, 'blocked_reason' => null, 'has_second_step' => false, 'order_count' => 0,
    ]);
    $this->getJson('/v1/admin/users/'.Str::uuid7())->assertNotFound()->assertJsonPath('code', 'not_found');
});

it('finds users by name, email, username and phone', function (string $searchText) {
    UserAccount::factory()->create(['email' => 'other@example.com', 'first_name' => 'Lan', 'last_name' => 'Tran']);

    expect(listUserEmails('q='.urlencode($searchText)))->toBe(['an@example.com']);
})->with(['an@', 'an.nguyen', '90123', 'Nguyễn Văn An', 'An Văn']);

it('filters by role, block and sign-up date', function () {
    UserAccount::factory()->withRoles(RoleCode::Customer, RoleCode::Admin)->create(['email' => 'both@example.com', 'created_at' => '2026-01-05 00:00:00']);
    changeUser($this->customerAccount, 'block', ['reason' => 'Fraud'])->assertOk();

    expect(listUserEmails('filter[role]=admin&sort=first_name'))->toHaveCount(2)->toContain('both@example.com', 'boss@example.com')
        ->and(listUserEmails('filter[role]=admin,customer'))->toHaveCount(3)
        ->and(listUserEmails('filter[is_blocked]=true'))->toBe(['an@example.com'])
        ->and(listUserEmails('filter[is_blocked]=false'))->toHaveCount(2)
        ->and(listUserEmails('filter[is_blocked]=true,false'))->toHaveCount(3)
        ->and(listUserEmails('filter[created_at][lte]=2026-02-01T00:00:00Z&filter[role]=customer&filter[is_blocked]=false'))->toBe(['both@example.com']);
    $this->getJson('/v1/admin/users?filter[role]=owner')->assertBadRequest();
    $this->getJson('/v1/admin/users?filter[is_blocked]=maybe')->assertBadRequest();
});

it('signs a blocked user out everywhere and explains it only after the right password', function () {
    $plainToken = $this->customerAccount->createToken('web')->plainTextToken;

    changeUser($this->customerAccount, 'block', ['reason' => ' Fraud '])->assertOk()
        ->assertJsonPath('blocked_reason', 'Fraud')->assertJsonPath('blocked_at', now()->toIso8601ZuluString());

    expect(readLastChange())->toEqual(['user.blocked', ['is_blocked' => ['old' => false, 'new' => true], 'blocked_reason' => ['old' => null, 'new' => 'Fraud']]]);
    dropAdminSession();
    $this->getJson('/v1/me', ['Authorization' => "Bearer {$plainToken}"])->assertUnauthorized();

    foreach (['/v1/auth/login', '/v1/admin/session'] as $signInPath) {
        $this->postJson($signInPath, ['login' => 'an@example.com', 'password' => 'wrong-password'])->assertUnauthorized()->assertJsonPath('code', 'invalid_credentials');
        $blockedResponse = $this->postJson($signInPath, ['login' => 'an@example.com', 'password' => UserAccountFactory::DEFAULT_PASSWORD]);
        $blockedResponse->assertForbidden()->assertJsonPath('code', 'account_blocked');
        expect($blockedResponse->content())->not->toContain('Fraud');
    }
});

it('refuses a token that a sign-in made at the same moment', function () {
    changeUser($this->customerAccount, 'block', ['reason' => 'Fraud'])->assertOk();
    $plainToken = $this->customerAccount->createToken('web')->plainTextToken;

    dropAdminSession();
    $this->getJson('/v1/me', ['Authorization' => "Bearer {$plainToken}"])->assertUnauthorized();
});

it('ends the running session of a blocked admin', function () {
    $otherAdmin = UserAccount::factory()->asAdmin()->create();
    changeUser($otherAdmin, 'block', ['reason' => 'Left the company'])->assertOk();

    useAdminSession($otherAdmin);
    $this->getJson('/v1/admin/users')->assertUnauthorized();
});

it('lets an unblocked user in again', function () {
    changeUser($this->customerAccount, 'block', ['reason' => 'Fraud'])->assertOk();
    changeUser($this->customerAccount, 'block', ['reason' => 'Again'])->assertConflict()->assertJsonPath('code', 'invalid_state');
    changeUser($this->customerAccount, 'unblock')->assertOk()->assertJsonPath('blocked_at', null)->assertJsonPath('blocked_reason', null);
    expect(readLastChange()[0])->toBe('user.unblocked');
    changeUser($this->customerAccount, 'unblock')->assertConflict()->assertJsonPath('detail', 'The user is not blocked.');

    $this->postJson('/v1/auth/login', ['login' => 'an@example.com', 'password' => UserAccountFactory::DEFAULT_PASSWORD])->assertOk();
});

it('needs a reason to block', function (mixed $reasonText, string $errorCode) {
    changeUser($this->customerAccount, 'block', ['reason' => $reasonText])
        ->assertUnprocessable()->assertJsonPath('errors.0.field', 'reason')->assertJsonPath('errors.0.code', $errorCode);
    expect($this->customerAccount->refresh()->isBlocked())->toBeFalse();
})->with([['', 'required'], [str_repeat('a', 501), 'too_long'], [5, 'invalid_type']]);

it('never lets admins lock themselves out', function () {
    changeUser($this->adminAccount, 'block', ['reason' => 'Oops'])->assertConflict()->assertJsonPath('code', 'invalid_state');
    changeUser($this->adminAccount, 'roles', ['roles' => ['customer']])->assertConflict()->assertJsonPath('detail', 'You cannot remove your own admin role.');

    expect($this->adminAccount->refresh()->isBlocked())->toBeFalse()
        ->and($this->adminAccount->hasRole(RoleCode::Admin))->toBeTrue()
        ->and(AdminChange::query()->count())->toBe(0);
    changeUser($this->adminAccount, 'roles', ['roles' => ['admin', 'customer']])->assertOk()->assertJsonPath('roles', ['admin', 'customer']);
});

it('changes roles, which works at once', function () {
    changeUser($this->customerAccount, 'roles', ['roles' => ['admin', 'admin']])->assertOk()->assertJsonPath('roles', ['admin']);
    expect(readLastChange())->toEqual(['user.roles_changed', ['roles' => ['old' => ['customer'], 'new' => ['admin']]]]);
    changeUser($this->customerAccount, 'roles', ['roles' => ['admin']])->assertOk();
    expect(AdminChange::query()->count())->toBe(1);
    // The new admin has to set up the second step.
    signInAdmin('an@example.com')->assertCreated()->assertJsonPath('next_step', 'two_factor_setup');

    changeUser($this->customerAccount, 'roles', ['roles' => ['customer']])->assertOk();
    useAdminSession($this->customerAccount);
    $this->getJson('/v1/admin/users')->assertForbidden();
});

describe('the setup code of a new admin', function () {
    beforeEach(function () {
        $this->newAdmin = UserAccount::factory()->asAdmin()->create(['email' => 'new@example.com']);
    });

    it('is shown once and opens the setup', function () {
        $this->freezeSecond();
        $codeResponse = changeUser($this->newAdmin, 'setup-code')->assertCreated()
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('expires_at', now()->addDay()->toIso8601ZuluString());
        $setupCode = $codeResponse->json('setup_code');

        expect($setupCode)->toMatch('/^([a-z2-7]{4}-){3}[a-z2-7]{4}$/')
            ->and(json_encode([DB::table('admin_setup_codes')->get(), DB::table('admin_changes')->get()]))->not->toContain($setupCode)
            ->and(AdminChange::query()->sole())
            ->action->toBe('user.setup_code_created')->admin_id->toBe($this->adminAccount->id)->target_id->toBe($this->newAdmin->id);

        $cookieText = readSessionCookie(signInAdmin('new@example.com'));
        $secretText = callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup', ['setup_code' => $setupCode])->assertOk()->json('secret');
        callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup/confirm', ['code' => makeTimeCode($secretText)])->assertOk();
        callWithCookie($cookieText, 'GET', "/v1/admin/users/{$this->newAdmin->id}")->assertJsonPath('has_second_step', true);
    });

    it('is not made for somebody who does not need it', function () {
        changeUser($this->customerAccount, 'setup-code')->assertConflict()->assertJsonPath('detail', 'The user is not an admin.');

        $this->newAdmin->twoFactorSecret()->create(['encrypted_secret' => 'any', 'confirmed_at' => now()]);
        changeUser($this->newAdmin, 'setup-code')->assertConflict()
            ->assertJsonPath('code', 'invalid_state')
            ->assertJsonPath('detail', 'The admin has an authenticator app already.');
        $this->assertDatabaseCount('admin_setup_codes', 0);
        $this->assertDatabaseCount('admin_changes', 0);
        $this->postJson('/v1/admin/users/'.Str::uuid7().'/setup-code')->assertNotFound();
    });

    it('is gone with the admin role', function () {
        changeUser($this->newAdmin, 'setup-code')->assertCreated();
        changeUser($this->newAdmin, 'roles', ['roles' => ['admin', 'customer']])->assertOk();
        $this->assertDatabaseCount('admin_setup_codes', 1);
        changeUser($this->newAdmin, 'roles', ['roles' => ['customer']])->assertOk();
        $this->assertDatabaseCount('admin_setup_codes', 0);
    });
});

it('refuses wrong roles', function (mixed $roleItems, string $fieldPath, string $errorCode) {
    changeUser($this->customerAccount, 'roles', ['roles' => $roleItems])
        ->assertUnprocessable()->assertJsonPath('errors.0.field', $fieldPath)->assertJsonPath('errors.0.code', $errorCode);
})->with([
    [[], 'roles', 'required'],
    [['owner'], 'roles.0', 'not_supported'],
    [['customer', 5], 'roles.1', 'invalid_type'],
    ['admin', 'roles', 'invalid_type'],
    [['a' => 'admin'], 'roles', 'invalid_type'],
]);

it('asks for the password again after five minutes', function () {
    $this->travel(6)->minutes();
    $changeItems = [['block', ['reason' => 'Fraud']], ['unblock', []], ['roles', ['roles' => ['admin']]], ['setup-code', []]];

    foreach ($changeItems as [$stepName, $bodyMap]) {
        changeUser($this->customerAccount, $stepName, $bodyMap)->assertForbidden()->assertJsonPath('code', 'password_confirmation_required');
    }

    $this->getJson('/v1/admin/users')->assertOk();
    $this->postJson('/v1/admin/session/confirm-password', ['password' => 'wrong-password'])
        ->assertUnprocessable()->assertJsonPath('errors.0.field', 'password')->assertJsonPath('errors.0.code', 'wrong_password');
    expect(readLastChange())->toBe(['admin.password_refused', []]);
    changeUser($this->customerAccount, 'block', ['reason' => 'Fraud'])->assertForbidden();
    $this->postJson('/v1/admin/session/confirm-password', ['password' => UserAccountFactory::DEFAULT_PASSWORD])->assertNoContent();
    changeUser($this->customerAccount, 'block', ['reason' => 'Fraud'])->assertOk();
});

it('ends the session when the password is guessed', function () {
    foreach (range(1, 5) as $attemptNumber) {
        $this->postJson('/v1/admin/session/confirm-password', ['password' => "guess-{$attemptNumber}"])->assertUnprocessable();
    }

    $this->postJson('/v1/admin/session/confirm-password', ['password' => 'guess-6'])->assertTooManyRequests()->assertHeader('Retry-After');
    expect(AdminSession::query()->count())->toBe(0);
});

it('is for admins only', function () {
    $userPath = "/v1/admin/users/{$this->customerAccount->id}";

    foreach ([['GET', '/v1/admin/users'], ['GET', $userPath], ['POST', "{$userPath}/block"], ['POST', "{$userPath}/unblock"], ['PUT', "{$userPath}/roles"], ['POST', "{$userPath}/setup-code"]] as [$httpMethod, $urlPath]) {
        expectAdminsOnly($httpMethod, $urlPath);
    }

    expectAdminsOnly('POST', '/v1/admin/session/confirm-password');
});
