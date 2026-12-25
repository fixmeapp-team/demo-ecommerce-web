<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\OrderProcessing\Enums\OrderStatus;
use Modules\OrderProcessing\Models\SalesOrder;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

it('gives admins the number of orders of each user', function () {
    useAdminSession(UserAccount::factory()->asAdmin()->create(['last_name' => 'A']));
    $buyerAccount = UserAccount::factory()->create(['last_name' => 'B']);
    SalesOrder::factory()->count(2)->for($buyerAccount, 'customerAccount')->create();
    SalesOrder::factory()->for($buyerAccount, 'customerAccount')->create(['status' => OrderStatus::Canceled]);

    $this->getJson('/v1/admin/users?sort=last_name')->assertOk()->assertJsonPath('items.*.order_count', [0, 3]);
    $this->getJson("/v1/admin/users/{$buyerAccount->id}")->assertOk()->assertJsonPath('order_count', 3);
});
