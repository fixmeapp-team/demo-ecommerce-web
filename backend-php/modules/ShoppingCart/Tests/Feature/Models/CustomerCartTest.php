<?php

declare(strict_types=1);

use App\Models\Market;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Modules\ShoppingCart\Models\CustomerCart;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

it('keeps the carts of before in Vietnam', function () {
    $cartMigration = require base_path('modules/ShoppingCart/Database/Migrations/2026_12_07_000015_add_market_to_carts_table.php');
    [$firstUser, $secondUser] = UserAccount::factory()->count(2)->create();
    $marketMap = Market::query()->pluck('id', 'code');
    $keptCart = CustomerCart::query()->create(['user_id' => $firstUser->id, 'market_id' => $marketMap['vn']]);
    CustomerCart::query()->create(['user_id' => $firstUser->id, 'market_id' => $marketMap['intl']]);

    $cartMigration->down();
    expect(Schema::hasColumn('carts', 'market_id'))->toBeFalse()->and(DB::table('carts')->pluck('id')->all())->toBe([$keptCart->id]);
    DB::table('carts')->insert(['id' => (string) Str::uuid7(), 'user_id' => $secondUser->id]);
    $cartMigration->up();

    expect(CustomerCart::query()->pluck('market_id')->all())->toBe([$marketMap['vn'], $marketMap['vn']]);
});
