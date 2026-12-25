<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeaders(['Origin' => ADMIN_APP_ORIGIN]);
    $this->adminAccount = UserAccount::factory()->asAdmin()->create(['email' => 'boss@example.com', 'username' => 'boss']);
    $this->cookieText = readSessionCookie(signInAdmin());
    $this->secretText = callWithCookie($this->cookieText, 'POST', '/v1/admin/session/two-factor-setup')->json('secret');
    callWithCookie($this->cookieText, 'POST', '/v1/admin/session/two-factor-setup/confirm', ['code' => makeTimeCode($this->secretText)])->assertOk();
});

it('resets the second step and ends the running sessions', function () {
    $shopToken = $this->adminAccount->createToken('web')->accessToken;

    $this->artisan('admin:reset-second-step', ['login' => 'Boss'])->assertSuccessful();

    callWithCookie($this->cookieText, 'GET', '/v1/admin/session')->assertUnauthorized();
    signInAdmin()->assertCreated()->assertJsonPath('next_step', 'two_factor_setup');
    $this->assertDatabaseCount('recovery_codes', 0);
    $this->assertModelExists($shopToken);
});

it('says so when the account does not exist', function () {
    $this->artisan('admin:reset-second-step', ['login' => 'nobody'])->expectsOutputToContain('No account')->assertFailed();
});
