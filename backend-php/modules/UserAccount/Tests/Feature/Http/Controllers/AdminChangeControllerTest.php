<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\UserAccount\Models\AdminChange;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeaders(['Accept-Language' => 'en', 'Origin' => ADMIN_APP_ORIGIN]);
    $this->adminAccount = UserAccount::factory()->asAdmin()->create(['email' => 'boss@example.com', 'username' => 'boss']);
});

/** Signs in and sets up the second step. Returns the cookie, the secret and a recovery code. */
function finishSignIn(): array
{
    $cookieText = readSessionCookie(signInAdmin());
    $secretText = callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup')->json('secret');
    $confirmResponse = callWithCookie($cookieText, 'POST', '/v1/admin/session/two-factor-setup/confirm', ['code' => makeTimeCode($secretText)])->assertOk();

    return [$cookieText, $secretText, $confirmResponse->json('recovery_codes.0')];
}

it('records signing in and out, and what went wrong', function () {
    [$cookieText, $secretText, $recoveryCode] = finishSignIn();
    callWithCookie($cookieText, 'DELETE', '/v1/admin/session')->assertNoContent();
    signInAdmin(plainPassword: 'my-other-password')->assertUnauthorized();
    $this->travel(2)->minutes();
    $secondCookie = readSessionCookie(signInAdmin());
    callWithCookie($secondCookie, 'POST', '/v1/admin/session/two-factor-code', ['code' => '000000'])->assertUnprocessable();
    callWithCookie($secondCookie, 'POST', '/v1/admin/session/two-factor-code', ['code' => makeTimeCode($secretText)])->assertOk();
    callWithCookie(readSessionCookie(signInAdmin()), 'POST', '/v1/admin/session/recovery-code', ['recovery_code' => $recoveryCode])->assertOk();
    // Ends a sign-in that was never complete.
    callWithCookie(readSessionCookie(signInAdmin()), 'DELETE', '/v1/admin/session')->assertNoContent();

    expect(AdminChange::query()->orderBy('id')->pluck('action')->all())->toBe([
        'admin.second_step_set_up', 'admin.signed_out', 'admin.sign_in_failed', 'admin.sign_in_failed', 'admin.signed_in', 'admin.recovery_code_used',
    ]);
    $recordText = AdminChange::query()->get()->toJson();
    expect($recordText)->not->toContain('my-other-password')->not->toContain('000000')->not->toContain($secretText)->not->toContain($recoveryCode);
});

it('does not record failed sign-ins of customers and unknown accounts', function () {
    UserAccount::factory()->create(['email' => 'customer@example.com']);

    signInAdmin('customer@example.com', 'wrong-password')->assertUnauthorized();
    signInAdmin('customer@example.com')->assertUnauthorized();
    signInAdmin('nobody@example.com')->assertUnauthorized();

    $this->assertDatabaseCount('admin_changes', 0);
});

it('records a reset on the server without an admin', function () {
    $this->artisan('admin:reset-second-step', ['login' => 'boss'])->assertSuccessful();

    expect(AdminChange::query()->sole())
        ->action->toBe('admin.second_step_reset')
        ->admin_id->toBeNull()
        ->ip_address->toBeNull()
        ->target_id->toBe($this->adminAccount->id);
});

it('keeps records as they are', function () {
    $this->artisan('admin:reset-second-step', ['login' => 'boss']);
    $adminChange = AdminChange::query()->sole();

    expect(fn () => $adminChange->update(['action' => 'other']))->toThrow(LogicException::class)
        ->and(fn () => $adminChange->delete())->toThrow(LogicException::class);
});

describe('GET /v1/admin/changes', function () {
    beforeEach(function () {
        $otherAdmin = UserAccount::factory()->asAdmin()->create(['email' => 'other@example.com']);
        $makeChange = function (UserAccount $adminAccount, string $actionName, string $targetLabel, string $createdAt): AdminChange {
            $this->travelTo($createdAt);

            return AdminChange::query()->create([
                'admin_id' => $adminAccount->id, 'action' => $actionName, 'target_type' => explode('.', $actionName)[0], 'target_id' => $adminAccount->id,
                'target_label' => $targetLabel, 'changed_fields' => [], 'ip_address' => '10.0.0.1',
            ]);
        };
        $makeChange($this->adminAccount, 'product.updated', 'PHN-1', '2026-12-01 10:00:00');
        $makeChange($otherAdmin, 'order.shipped', 'ORD-1', '2026-12-02 10:00:00');
        $makeChange($this->adminAccount, 'product.deleted', 'PHN-2', '2026-12-03 10:00:00');
        $this->travelBack();
        $this->actingAs($this->adminAccount, 'sanctum');
    });

    it('lists the newest first, and filters', function (string $queryText, array $expectedLabelItems) {
        $this->getJson('/v1/admin/changes?'.str_replace('{admin}', $this->adminAccount->id, $queryText))
            ->assertOk()
            ->assertJsonPath('items.*.target_label', $expectedLabelItems);
    })->with([
        ['', ['PHN-2', 'ORD-1', 'PHN-1']],
        ['sort=created_at', ['PHN-1', 'ORD-1', 'PHN-2']],
        ['filter[admin_id]={admin}', ['PHN-2', 'PHN-1']],
        ['filter[action]=product.updated,order.shipped', ['ORD-1', 'PHN-1']],
        ['filter[target_type]=product', ['PHN-2', 'PHN-1']],
        ['filter[target_id]={admin}', ['PHN-2', 'PHN-1']],
        ['filter[created_at][gte]=2026-12-02T00:00:00Z', ['PHN-2', 'ORD-1']],
        ['q=phn-1', ['PHN-1']],
    ]);

    it('pages', function () {
        $nextCursor = $this->getJson('/v1/admin/changes?limit=2')->assertJsonPath('has_more', true)->json('next_cursor');

        $this->getJson("/v1/admin/changes?limit=2&cursor={$nextCursor}")->assertJsonPath('items.*.target_label', ['PHN-1'])->assertJsonPath('has_more', false);
    });

    it('shows the admin and an empty map when no field changed', function () {
        $changeResponse = $this->getJson('/v1/admin/changes?limit=1')->assertJsonPath('items.0.admin.email', 'boss@example.com');

        expect($changeResponse->getContent())->toContain('"changed_fields":{}');
    });

    it('is for admins only', function () {
        $this->actingAs(UserAccount::factory()->create(), 'sanctum')->getJson('/v1/admin/changes')->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->getJson('/v1/admin/changes')->assertUnauthorized();
    });

    it('can only be read', function (string $httpMethod) {
        $this->json($httpMethod, '/v1/admin/changes')->assertMethodNotAllowed();
    })->with(['POST', 'PATCH', 'PUT', 'DELETE']);
});
