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

it('shows the current code of the demo admin, but not in production', function () {
    $this->freezeSecond();
    $this->artisan('admin:show-code', ['login' => 'boss'])->expectsOutput(makeTimeCode($this->secretText))->assertSuccessful();
    $this->artisan('admin:show-code', ['login' => 'nobody'])->assertFailed();

    $this->app->detectEnvironment(fn () => 'production');
    $this->artisan('admin:show-code', ['login' => 'boss'])->expectsOutputToContain('Not available')->assertFailed();
});
