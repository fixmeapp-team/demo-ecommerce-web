<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\UserAccount\Enums\RoleCode;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

beforeEach(fn () => $this->withHeader('Accept-Language', 'en'));

describe('GET /v1/me', function () {
    it('returns the signed-in user', function () {
        $currentUser = UserAccount::factory()->create();

        $this->actingAs($currentUser, 'sanctum')->getJson('/v1/me')
            ->assertOk()
            ->assertExactJsonStructure(['id', 'name', 'email', 'phone', 'role', 'created_at', 'updated_at'])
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
        $this->currentUser = UserAccount::factory()->create(['name' => 'Old Name', 'email' => 'user@example.com', 'phone' => '+84901234567']);
        $this->actingAs($this->currentUser, 'sanctum');
    });

    it('changes only the fields sent', function () {
        $this->patchJson('/v1/me', ['name' => 'New Name'])
            ->assertOk()
            ->assertJsonPath('name', 'New Name')
            ->assertJsonPath('phone', '+84901234567');
        $this->patchJson('/v1/me', ['phone' => '+84912345678'])
            ->assertOk()
            ->assertJsonPath('name', 'New Name')
            ->assertJsonPath('phone', '+84912345678');
    });

    it('removes the phone number with null', function () {
        $this->patchJson('/v1/me', ['phone' => null])->assertOk()->assertJsonPath('phone', null);

        expect($this->currentUser->refresh()->phone)->toBeNull();
    });

    it('ignores email, password and role', function () {
        $oldPassword = $this->currentUser->password;

        $this->patchJson('/v1/me', ['name' => 'New Name', 'email' => 'other@example.com', 'role' => 'admin', 'password' => 'another-password'])
            ->assertOk()
            ->assertJsonPath('email', 'user@example.com')
            ->assertJsonPath('role', 'customer');

        expect($this->currentUser->refresh())
            ->role->toBe(RoleCode::Customer)
            ->password->toBe($oldPassword);
    });

    it('refuses wrong values', function (array $requestBody, string $fieldPath, string $errorCode) {
        $this->patchJson('/v1/me', $requestBody)
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', $fieldPath)
            ->assertJsonPath('errors.0.code', $errorCode);
    })->with([
        'name null' => [['name' => null], 'name', 'required'],
        'name empty' => [['name' => ''], 'name', 'required'],
        'name too long' => [['name' => str_repeat('n', 101)], 'name', 'too_long'],
        'phone not E.164' => [['phone' => '12345'], 'phone', 'invalid_phone'],
    ]);

    it('needs a token', function () {
        $this->app['auth']->forgetGuards();

        $this->patchJson('/v1/me', ['name' => 'New Name'])->assertUnauthorized();
    });
});
