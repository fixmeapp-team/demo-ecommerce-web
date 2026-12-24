<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

beforeEach(fn () => $this->withHeader('Accept-Language', 'en'));

describe('GET /v1/me', function () {
    it('returns the signed-in user', function () {
        $currentUser = UserAccount::factory()->create();

        $this->actingAs($currentUser, 'sanctum')->getJson('/v1/me')
            ->assertOk()
            ->assertExactJsonStructure(['id', 'username', 'first_name', 'middle_name', 'last_name', 'email', 'phone', 'phone_country_code', 'roles', 'created_at', 'updated_at'])
            ->assertJsonPath('id', $currentUser->id)
            ->assertJsonPath('phone', null);
    });

    it('answers 401 without a valid token', function (?string $authorizationText) {
        $this->getJson('/v1/me', $authorizationText === null ? [] : ['Authorization' => $authorizationText])
            ->assertUnauthorized()
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonPath('code', 'unauthenticated');
    })->with([
        'no token' => [null],
        'unknown token' => ['Bearer 1|unknown'],
        'not a token' => ['Bearer nonsense'],
        'another scheme' => ['Basic dXNlcjpwYXNz'],
    ]);

    it('answers 401 to a caller that does not ask for JSON', function () {
        $this->get('/v1/me')->assertUnauthorized()->assertJsonPath('code', 'unauthenticated');
    });

    it('answers 401 for an expired token', function () {
        $accessToken = UserAccount::factory()->create()->createToken('web', expiresAt: now()->subMinute())->plainTextToken;

        $this->getJson('/v1/me', ['Authorization' => "Bearer {$accessToken}"])->assertUnauthorized();
    });
});

describe('PATCH /v1/me', function () {
    beforeEach(function () {
        $this->currentUser = UserAccount::factory()->create([
            'username' => 'old.name', 'first_name' => 'Old', 'middle_name' => 'Middle', 'last_name' => 'Name',
            'email' => 'user@example.com', 'phone' => '+84901234567', 'phone_country_code' => 'VN',
        ]);
        $this->actingAs($this->currentUser, 'sanctum');
    });

    it('changes only the fields sent', function () {
        $this->patchJson('/v1/me', ['first_name' => 'New', 'username' => 'New.Name'])
            ->assertOk()
            ->assertJsonPath('first_name', 'New')
            ->assertJsonPath('last_name', 'Name')
            ->assertJsonPath('username', 'new.name')
            ->assertJsonPath('phone', '+84901234567');
        $this->patchJson('/v1/me', ['phone' => '+14155550100', 'phone_country_code' => 'US'])
            ->assertOk()
            ->assertJsonPath('first_name', 'New')
            ->assertJsonPath('phone', '+14155550100')
            ->assertJsonPath('phone_country_code', 'US');
    });

    it('removes the optional fields with null', function (array $requestBody, array $removedFieldItems) {
        $this->patchJson('/v1/me', $requestBody)->assertOk();

        expect($this->currentUser->refresh()->only($removedFieldItems))->toBe(array_fill_keys($removedFieldItems, null));
    })->with([
        'username' => [['username' => null], ['username']],
        'middle name' => [['middle_name' => null], ['middle_name']],
        'phone, with its country' => [['phone' => null], ['phone', 'phone_country_code']],
        'country, with its phone' => [['phone_country_code' => null], ['phone', 'phone_country_code']],
    ]);

    it('keeps its own username and refuses the one of somebody else', function () {
        UserAccount::factory()->create(['username' => 'taken']);

        $this->patchJson('/v1/me', ['username' => 'old.name'])->assertOk();
        $this->patchJson('/v1/me', ['username' => 'Taken'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'username')
            ->assertJsonPath('errors.0.code', 'already_taken');
    });

    it('ignores email, password and roles', function () {
        $oldPassword = $this->currentUser->password;

        $this->patchJson('/v1/me', ['first_name' => 'New', 'email' => 'other@example.com', 'roles' => ['admin'], 'password' => 'another-password'])
            ->assertOk()
            ->assertJsonPath('email', 'user@example.com')
            ->assertJsonPath('roles', ['customer']);

        expect($this->currentUser->refresh()->password)->toBe($oldPassword);
    });

    it('refuses wrong values', function (array $requestBody, string $fieldPath, string $errorCode) {
        $this->patchJson('/v1/me', $requestBody)
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', $fieldPath)
            ->assertJsonPath('errors.0.code', $errorCode);
    })->with([
        'first name null' => [['first_name' => null], 'first_name', 'required'],
        'last name empty' => [['last_name' => ''], 'last_name', 'required'],
        'last name too long' => [['last_name' => str_repeat('n', 256)], 'last_name', 'too_long'],
        'phone not E.164' => [['phone' => '12345', 'phone_country_code' => 'VN'], 'phone', 'invalid_phone'],
        'phone without its country' => [['phone' => '+84912345678'], 'phone_country_code', 'required'],
    ]);

    it('needs a token', function () {
        $this->app['auth']->forgetGuards();

        $this->patchJson('/v1/me', ['first_name' => 'New'])->assertUnauthorized();
    });
});
