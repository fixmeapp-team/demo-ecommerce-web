<?php

declare(strict_types=1);

use App\Models\IdempotencyKey;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

it('is deleted after 24 hours, not before', function () {
    $userId = UserAccount::factory()->create()->id;

    foreach (['old' => 25, 'recent' => 23] as $idempotencyKey => $ageHours) {
        $this->travel(-$ageHours)->hours();
        IdempotencyKey::query()->create([
            'user_id' => $userId, 'idempotency_key' => $idempotencyKey, 'request_hash' => str_repeat('a', 64),
            'response_status' => 200, 'response_body' => '{}',
        ]);
        $this->travelBack();
    }

    $this->artisan('model:prune', ['--model' => [IdempotencyKey::class]])->assertSuccessful();

    expect(IdempotencyKey::query()->pluck('idempotency_key')->all())->toBe(['recent']);
});
