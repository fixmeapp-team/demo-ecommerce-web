<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Modules\UserAccount\Database\Factories\UserAccountFactory;
use Modules\UserAccount\Models\AdminChange;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\Base32Text;
use Modules\UserAccount\Services\SecretCipher;
use Modules\UserAccount\Services\SetupCodeIssuer;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeaders(['Accept-Language' => 'en', 'Origin' => ADMIN_APP_ORIGIN]);
    $this->freezeSecond();
    $this->adminAccount = UserAccount::factory()->asAdmin()->create(['email' => 'boss@example.com', 'username' => 'boss']);
});

/** Signs in and sets up the authenticator app. Returns the cookie, the secret and the recovery codes. */
function setUpSecondStep(): array
{
    $cookieText = readSessionCookie(signInAdmin()->assertJsonPath('next_step', 'two_factor_setup'));
    $secretText = startSecondStepSetup($cookieText, test()->adminAccount)->assertOk()->json('secret');
    $recoveryCodeItems = callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup/confirm', ['code' => makeTimeCode($secretText)])
        ->assertOk()
        ->json('recovery_codes');

    return [$cookieText, $secretText, $recoveryCodeItems];
}

function sendCode(string $cookieText, string $typedCode)
{
    return callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-code', ['code' => $typedCode]);
}

describe('the setup', function () {
    it('completes the first sign-in and shows ten recovery codes', function () {
        $cookieText = readSessionCookie(signInAdmin());
        $setupResponse = startSecondStepSetup($cookieText, test()->adminAccount)
            ->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private');
        $secretText = $setupResponse->json('secret');

        expect(strlen(Base32Text::decode($secretText)))->toBe(20)
            ->and($setupResponse->json('otpauth_uri'))->toBe(
                "otpauth://totp/Demo%20Shop:boss%40example.com?secret={$secretText}&issuer=Demo%20Shop&algorithm=SHA1&digits=6&period=30",
            );

        $confirmResponse = callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup/confirm', ['code' => makeTimeCode($secretText)])
            ->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('session.next_step', null)
            ->assertJsonPath('session.user.email', 'boss@example.com');

        expect($confirmResponse->json('recovery_codes'))->toHaveCount(10)->each->toMatch('/^([a-z2-7]{4}-){3}[a-z2-7]{4}$/');
        expect(array_unique($confirmResponse->json('recovery_codes')))->toHaveCount(10);
        callWithCookie($cookieText, 'GET', '/v1/admin/products')->assertOk();
    });

    it('opens nothing else before it is done', function () {
        $cookieText = readSessionCookie(signInAdmin());

        callWithCookie($cookieText, 'GET', '/v1/admin/products')
            ->assertForbidden()
            ->assertJsonPath('code', 'second_step_required')
            ->assertJsonPath('title', 'Enter the code from your authenticator app');
        callWithCookie($cookieText, 'GET', '/v1/admin/session')->assertOk()->assertJsonPath('next_step', 'two_factor_setup');
    });

    it('is not done with a wrong code', function () {
        $cookieText = readSessionCookie(signInAdmin());
        callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup/confirm', ['code' => '000000'])->assertConflict();
        $secretText = startSecondStepSetup($cookieText, test()->adminAccount)->json('secret');

        callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup/confirm', ['code' => makeTimeCode($secretText, 5)])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'code')
            ->assertJsonPath('errors.0.code', 'invalid_code');
        callWithCookie($cookieText, 'GET', '/v1/admin/products')->assertForbidden();
        $this->assertDatabaseCount('recovery_codes', 0);
    });

    it('takes only the newest secret', function () {
        $cookieText = readSessionCookie(signInAdmin());
        [$setupCode] = app(SetupCodeIssuer::class)->issue($this->adminAccount);
        $firstSecret = callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup', ['setup_code' => $setupCode])->json('secret');
        $secondSecret = callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup', ['setup_code' => $setupCode])->json('secret');

        callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup/confirm', ['code' => makeTimeCode($firstSecret)])->assertUnprocessable();
        callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup/confirm', ['code' => makeTimeCode($secondSecret)])->assertOk();
    });

    it('confirms only the secret that the code was checked with', function () {
        $cookieText = readSessionCookie(signInAdmin());
        [$setupCode] = app(SetupCodeIssuer::class)->issue($this->adminAccount);
        callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup', ['setup_code' => $setupCode])->assertOk();
        $checkedSecret = $this->adminAccount->twoFactorSecret()->sole();
        callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup', ['setup_code' => $setupCode])->assertOk();

        expect($checkedSecret->confirmSecret())->toBeFalse()
            ->and($this->adminAccount->twoFactorSecret()->sole()->confirmed_at)->toBeNull();
    });

    it('cannot be started again with the password alone', function () {
        [$completeCookie] = setUpSecondStep();
        $cookieText = readSessionCookie(signInAdmin()->assertJsonPath('next_step', 'two_factor_code'));

        foreach ([$cookieText, $completeCookie] as $testedCookie) {
            callWithCookie($testedCookie, 'POST', '/v1/admin/session/two-factor-setup', ['setup_code' => 'any'])->assertConflict()->assertJsonPath('code', 'invalid_state');
        }
    });

    it('keeps no secret in clear text', function () {
        [, $secretText, $recoveryCodeItems] = setUpSecondStep();
        $secretRow = DB::table('two_factor_secrets')->sole();
        $databaseText = json_encode([$secretRow, DB::table('recovery_codes')->get()]);

        expect($databaseText)->not->toContain($secretText)->not->toContain(...$recoveryCodeItems)
            ->and((new SecretCipher)->decrypt($secretRow->encrypted_secret, $this->adminAccount->id))->toBe(Base32Text::decode($secretText));
    });
});

describe('the setup code', function () {
    beforeEach(function () {
        $this->cookieText = readSessionCookie(signInAdmin());
        [$this->setupCode] = app(SetupCodeIssuer::class)->issue($this->adminAccount);
    });

    function startSetupWith(mixed $setupCode): TestResponse
    {
        return callWithCookie(test()->cookieText, 'POST', '/v1/admin/session/two-factor-setup', ['setup_code' => $setupCode]);
    }

    function finishSetup(TestResponse $startResponse): TestResponse
    {
        return callWithCookie(test()->cookieText, 'POST', '/v1/admin/session/two-factor-setup/confirm', [
            'code' => makeTimeCode($startResponse->assertOk()->json('secret')),
        ]);
    }

    it('is needed, and has to be right', function (mixed $setupCode, string $errorCode) {
        startSetupWith($setupCode)
            ->assertUnprocessable()
            ->assertJsonMissingPath('secret')
            ->assertJsonPath('errors.0.field', 'setup_code')
            ->assertJsonPath('errors.0.code', $errorCode);
        $this->assertDatabaseCount('two_factor_secrets', 0);
    })->with([[null, 'required'], ['', 'required'], [5, 'invalid_type'], [str_repeat('a', 101), 'too_long'], ['aaaa-bbbb-cccc-dddd', 'invalid_code']]);

    it('does not open the setup when there is none', function () {
        $this->adminAccount->setupCode()->delete();

        startSetupWith($this->setupCode)->assertUnprocessable()->assertJsonPath('errors.0.code', 'invalid_code');
    });

    it('is not the one of another admin', function () {
        [$otherCode] = app(SetupCodeIssuer::class)->issue(UserAccount::factory()->asAdmin()->create());

        startSetupWith($otherCode)->assertUnprocessable();
    });

    it('may be typed in capitals and without dashes', function () {
        startSetupWith(' '.strtoupper(str_replace('-', '', $this->setupCode)).' ')->assertOk();
    });

    it('ends after 24 hours', function () {
        $this->travel(24)->hours();
        $this->cookieText = readSessionCookie(signInAdmin());

        startSetupWith($this->setupCode)->assertUnprocessable()->assertJsonPath('errors.0.code', 'invalid_code');
    });

    it('starts the setup again until it is finished, and never after', function () {
        startSetupWith($this->setupCode)->assertOk();
        finishSetup(startSetupWith($this->setupCode))->assertOk();
        $this->assertDatabaseCount('admin_setup_codes', 0);

        $this->adminAccount->twoFactorSecret()->delete();
        $this->cookieText = readSessionCookie(signInAdmin());
        startSetupWith($this->setupCode)->assertUnprocessable();
    });

    it('ends a setup that was started with an older one', function () {
        $startResponse = startSetupWith($this->setupCode);
        [$newCode] = app(SetupCodeIssuer::class)->issue($this->adminAccount);

        finishSetup($startResponse)->assertConflict();
        startSetupWith($this->setupCode)->assertUnprocessable();
        finishSetup(startSetupWith($newCode))->assertOk();
    });

    it('is needed to finish as well', function () {
        $startResponse = startSetupWith($this->setupCode);
        $this->adminAccount->setupCode()->delete();

        finishSetup($startResponse)->assertConflict();
        callWithCookie($this->cookieText, 'GET', '/v1/admin/products')->assertForbidden();
        expect($this->adminAccount->twoFactorSecret()->sole()->confirmed_at)->toBeNull();
    });

    it('cannot be guessed, also over several sign-ins', function () {
        foreach (range(1, 5) as $tryNumber) {
            startSetupWith('aaaa-bbbb-cccc-dddd')->assertUnprocessable();
            $this->cookieText = readSessionCookie(signInAdmin());
        }

        startSetupWith($this->setupCode)->assertTooManyRequests()->assertHeader('Retry-After');
        callWithCookie($this->cookieText, 'GET', '/v1/admin/session')->assertUnauthorized();
        expect(AdminChange::query()->pluck('action')->all())->toBe(array_fill(0, 5, 'admin.sign_in_failed'));
    });
});

describe('the code at sign-in', function () {
    beforeEach(function () {
        [, $this->secretText, $this->recoveryCodeItems] = setUpSecondStep();
        $this->travel(5)->minutes();
        $this->cookieText = readSessionCookie(signInAdmin()->assertJsonPath('next_step', 'two_factor_code'));
    });

    it('completes the session', function () {
        sendCode($this->cookieText, makeTimeCode($this->secretText))->assertOk()->assertJsonPath('next_step', null);
        callWithCookie($this->cookieText, 'GET', '/v1/admin/products')->assertOk();
        sendCode($this->cookieText, makeTimeCode($this->secretText, 1))->assertConflict();
    });

    it('allows for clocks that differ by one step', function (int $stepOffset, int $expectedStatus) {
        sendCode($this->cookieText, makeTimeCode($this->secretText, $stepOffset))->assertStatus($expectedStatus);
    })->with([[-2, 422], [-1, 200], [1, 200], [2, 422]]);

    it('works once', function () {
        $typedCode = makeTimeCode($this->secretText);
        sendCode($this->cookieText, $typedCode)->assertOk();

        $secondCookie = readSessionCookie(signInAdmin());
        sendCode($secondCookie, $typedCode)->assertUnprocessable()->assertJsonPath('errors.0.code', 'invalid_code');
        // Nor do the codes before it.
        sendCode($secondCookie, makeTimeCode($this->secretText, -1))->assertUnprocessable();
        sendCode($secondCookie, makeTimeCode($this->secretText, 1))->assertOk();
    });

    it('is checked for its form first', function (mixed $typedCode, string $fieldCode) {
        callWithCookie($this->cookieText, 'POST', '/v1/admin/session/two-factor-code', ['code' => $typedCode])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', $fieldCode);
    })->with([[null, 'required'], ['12345', 'invalid_format'], ['12345a', 'invalid_format'], [123456, 'invalid_type']]);

    it('leaves a running session alone when somebody guesses codes', function () {
        sendCode($this->cookieText, makeTimeCode($this->secretText))->assertOk();
        $otherCookie = readSessionCookie(signInAdmin());

        foreach (range(1, 6) as $attemptNumber) {
            sendCode($otherCookie, '000000');
        }

        callWithCookie($this->cookieText, 'POST', '/v1/admin/session/confirm-password', ['password' => UserAccountFactory::DEFAULT_PASSWORD])->assertNoContent();
    });

    it('works from an earlier address of the admin while somebody guesses elsewhere', function () {
        // setUpSecondStep() signed in from 127.0.0.1.
        useAddress('203.0.113.1');
        $foreignCookie = readSessionCookie(signInAdmin());

        foreach (range(1, 5) as $attemptNumber) {
            sendCode($foreignCookie, '000000')->assertUnprocessable();
        }

        sendCode($foreignCookie, makeTimeCode($this->secretText))->assertTooManyRequests();
        useAddress('127.0.0.1');
        sendCode($this->cookieText, makeTimeCode($this->secretText))->assertOk();
    });

    it('stops guessing, also over several sign-ins', function () {
        foreach (range(1, 3) as $attemptNumber) {
            sendCode($this->cookieText, '000000')->assertUnprocessable();
        }

        $secondCookie = readSessionCookie(signInAdmin());

        foreach (range(4, 5) as $attemptNumber) {
            sendCode($secondCookie, '000000')->assertUnprocessable();
        }

        sendCode($secondCookie, makeTimeCode($this->secretText))
            ->assertTooManyRequests()
            ->assertHeader('Retry-After')
            ->assertJsonPath('code', 'rate_limited');
        callWithCookie($secondCookie, 'GET', '/v1/admin/session')->assertUnauthorized();
        sendCode(readSessionCookie(signInAdmin()), makeTimeCode($this->secretText))->assertTooManyRequests();

        $this->travel(16)->minutes();
        sendCode(readSessionCookie(signInAdmin()), makeTimeCode($this->secretText))->assertOk();
    });

    it('can be replaced by a recovery code, once', function () {
        $typedCode = strtoupper(str_replace('-', ' ', $this->recoveryCodeItems[3]));
        $sendRecoveryCode = fn (string $cookieText) => callWithCookie($cookieText, 'POST', '/v1/admin/session/recovery-code', ['recovery_code' => $typedCode]);

        $sendRecoveryCode($this->cookieText)->assertOk()->assertJsonPath('next_step', null);
        callWithCookie($this->cookieText, 'GET', '/v1/admin/products')->assertOk();
        $sendRecoveryCode(readSessionCookie(signInAdmin()))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'recovery_code')
            ->assertJsonPath('errors.0.code', 'invalid_code');
    });

    it('does not take the recovery code of another admin', function () {
        $otherAdmin = UserAccount::factory()->asAdmin()->create(['email' => 'other@example.com']);
        $otherCookie = readSessionCookie(signInAdmin('other@example.com'));
        $secretText = startSecondStepSetup($otherCookie, $otherAdmin)->json('secret');
        $otherCode = callWithCookie($otherCookie, 'POST', '/v1/admin/session/two-factor-setup/confirm', ['code' => makeTimeCode($secretText)])->json('recovery_codes.0');

        callWithCookie($this->cookieText, 'POST', '/v1/admin/session/recovery-code', ['recovery_code' => $otherCode])->assertUnprocessable();
    });

    it('answers in the request language', function () {
        $this->withHeader('Accept-Language', 'vi');

        sendCode($this->cookieText, '000000')->assertJsonPath('errors.0.message', 'Mã không đúng hoặc đã được dùng. Hãy chờ mã tiếp theo.');
    });

    it('needs a session and a page of the admin app', function () {
        sendCode('1|not-a-session', '000000')->assertUnauthorized();
        $this->withHeader('Origin', 'https://evil.example');
        sendCode($this->cookieText, makeTimeCode($this->secretText))->assertForbidden()->assertJsonPath('code', 'forbidden');
        expect(AdminSession::query()->latest('id')->first()->isComplete())->toBeFalse();
    });
});
