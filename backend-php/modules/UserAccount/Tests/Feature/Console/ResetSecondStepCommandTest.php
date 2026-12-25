<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeaders(['Origin' => ADMIN_APP_ORIGIN]);
    $this->adminAccount = UserAccount::factory()->asAdmin()->create(['email' => 'boss@example.com', 'username' => 'boss']);
    $this->cookieText = readSessionCookie(signInAdmin());
    $this->secretText = startSecondStepSetup($this->cookieText, test()->adminAccount)->json('secret');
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

it('makes a setup code, which the next sign-in needs', function () {
    Artisan::call('admin:reset-second-step', ['login' => 'boss']);
    preg_match('/([a-z2-7]{4}-){3}[a-z2-7]{4}/', Artisan::output(), $codeMatch);
    $cookieText = readSessionCookie(signInAdmin());

    callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup', ['setup_code' => 'other'])->assertUnprocessable();
    callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup', ['setup_code' => $codeMatch[0]])->assertOk();
});

it('is for admins only', function () {
    UserAccount::factory()->create(['username' => 'an.nguyen']);

    $this->artisan('admin:reset-second-step', ['login' => 'an.nguyen'])->expectsOutputToContain('not an admin')->assertFailed();
    $this->assertDatabaseCount('admin_setup_codes', 0);
});

it('says so when the account does not exist', function () {
    $this->artisan('admin:reset-second-step', ['login' => 'nobody'])->expectsOutputToContain('No account')->assertFailed();
});
