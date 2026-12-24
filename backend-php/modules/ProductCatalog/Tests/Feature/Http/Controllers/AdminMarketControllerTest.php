<?php

declare(strict_types=1);

use App\Models\Market;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\UserAccount\Models\AdminChange;

uses(RefreshDatabase::class);

const MARKETS_PATH = '/v1/admin/markets';

beforeEach(function () {
    $this->withHeader('Accept-Language', 'en');
    useAdminSession();
});

it('lists every market, also one that is switched off', function () {
    Market::query()->where('code', 'intl')->update(['is_active' => false, 'position' => 0]);
    Market::query()->where('code', 'vn')->update(['position' => 1]);

    $this->getJson(MARKETS_PATH)->assertOk()->assertExactJson([
        'items' => [
            ['code' => 'intl', 'name' => 'International', 'locale' => 'en-US', 'currency' => 'USD', 'country_code' => null, 'is_default' => false, 'is_active' => false, 'position' => 0, 'updated_at' => Market::query()->where('code', 'intl')->sole()->updated_at?->toIso8601ZuluString()],
            ['code' => 'vn', 'name' => 'Việt Nam', 'locale' => 'vi-VN', 'currency' => 'VND', 'country_code' => 'VN', 'is_default' => true, 'is_active' => true, 'position' => 1, 'updated_at' => Market::query()->where('code', 'vn')->sole()->updated_at?->toIso8601ZuluString()],
        ],
        'next_cursor' => null,
        'has_more' => false,
    ]);
});

it('changes the default market and its language everywhere, and records both markets', function () {
    ProductItem::factory()->create();
    $this->patchJson(MARKETS_PATH.'/intl', ['is_default' => true])->assertOk()->assertJsonPath('is_default', true);
    app()->forgetScopedInstances();

    expect(Market::query()->where('is_default', true)->pluck('code')->all())->toBe(['intl']);
    expect(AdminChange::query()->orderBy('target_label')->get()->map(fn (AdminChange $adminChange): array => [$adminChange->action, $adminChange->target_label, $adminChange->changed_fields])->all())->toBe([
        ['market.updated', 'intl', ['is_default' => ['old' => false, 'new' => true]]],
        ['market.updated', 'vn', ['is_default' => ['old' => true, 'new' => false]]],
    ]);
    $this->getJson('/v1/languages')->assertJsonPath('items.0.code', 'en')->assertJsonPath('items.0.is_default', true)->assertJsonPath('items.1.is_default', false);
    $this->getJson('/v1/products', ['Accept-Language' => 'fr'])->assertHeader('Content-Language', 'en')->assertHeader('Content-Market', 'intl');

    // Again: nothing changes, so nothing is recorded.
    $this->patchJson(MARKETS_PATH.'/intl', ['is_default' => true])->assertOk();
    expect(AdminChange::query()->count())->toBe(2);
});

it('switches a market off and on, and changes its name and position', function () {
    $this->patchJson(MARKETS_PATH.'/intl', ['is_active' => false, 'name' => ' World ', 'position' => 7])->assertOk()
        ->assertJsonPath('is_active', false)->assertJsonPath('name', 'World')->assertJsonPath('position', 7);
    expect(array_keys(readLastChange()[1]))->toBe(['name', 'position', 'is_active']);

    app()->forgetScopedInstances();
    $this->getJson('/v1/products', ['X-Market' => 'intl'])->assertBadRequest()->assertJsonPath('code', 'unknown_market');
    $this->patchJson(MARKETS_PATH.'/intl', ['is_active' => true])->assertOk();
    app()->forgetScopedInstances();
    $this->getJson('/v1/products', ['X-Market' => 'intl'])->assertOk();
});

it('opens a market and makes it the default at once', function () {
    Market::query()->where('code', 'intl')->update(['is_active' => false]);

    $this->patchJson(MARKETS_PATH.'/intl', ['is_default' => true])->assertConflict()->assertJsonPath('code', 'invalid_state');
    $this->patchJson(MARKETS_PATH.'/intl', ['is_default' => true, 'is_active' => true])->assertOk();
});

it('never closes the default market, which is also the last one', function (bool $isOtherOpen) {
    Market::query()->where('code', 'intl')->update(['is_active' => $isOtherOpen]);

    $this->patchJson(MARKETS_PATH.'/vn', ['is_active' => false])->assertConflict()->assertJsonPath('code', 'invalid_state');
    expect(Market::query()->where('code', 'vn')->sole()->is_active)->toBeTrue()
        ->and(AdminChange::query()->count())->toBe(0);
})->with(['others are open' => true, 'it is the last' => false]);

it('counts the names that are missing, and changes nothing', function () {
    $productCategory = ProductCategory::factory()->create(['name' => ['vi' => 'Sách']]);
    // Products have names in the language of each market, so they stop nothing.
    ProductItem::factory()->for($productCategory)->create();

    $this->patchJson(MARKETS_PATH.'/intl', ['is_default' => true])->assertConflict()->assertJsonPath('code', 'names_missing')->assertJsonPath('errors', [
        ['field' => 'categories', 'code' => 'missing_name', 'message' => '1 category has no English name.'],
    ]);
    expect(Market::query()->where('is_default', true)->sole()->code)->toBe('vn');
    $this->getJson('/v1/admin/categories?filter[missing_language]=en')->assertJsonCount(1, 'items');
    $this->getJson('/v1/admin/categories?filter[missing_language]=vi')->assertJsonCount(0, 'items');
    $this->getJson('/v1/admin/categories?filter[missing_language]=vi,en')->assertJsonCount(1, 'items');
    $this->getJson('/v1/admin/categories?filter[missing_language]=fr')->assertBadRequest();
    // Anything else about the market can change.
    $this->patchJson(MARKETS_PATH.'/intl', ['position' => 3])->assertOk();
});

it('needs names in the new default language from then on', function () {
    $this->patchJson(MARKETS_PATH.'/intl', ['is_default' => true])->assertOk();

    $this->postJson('/v1/admin/categories', ['slug' => 'loa', 'name' => ['vi' => 'Loa']])->assertUnprocessable()->assertJsonPath('errors.0.code', 'missing_default_language');
    $this->postJson('/v1/admin/categories', ['slug' => 'loa', 'name' => ['en' => 'Speakers']])->assertCreated()->assertJsonPath('name', ['en' => 'Speakers']);
});

it('sorts by any language that a name has', function () {
    foreach (['b' => ['vi' => 'B'], 'a' => ['en' => 'A'], 'c' => ['vi' => 'C', 'en' => 'Z']] as $slugText => $nameMap) {
        ProductCategory::factory()->create(['slug' => $slugText, 'name' => $nameMap]);
    }

    expect($this->getJson('/v1/admin/categories?sort=name', ['Accept-Language' => 'vi'])->json('items.*.slug'))->toBe(['a', 'b', 'c']);
});

it('refuses wrong fields', function (array $bodyMap, string $fieldName, string $errorCode) {
    $this->patchJson(MARKETS_PATH.'/intl', $bodyMap)->assertUnprocessable()->assertJsonPath('errors.0.field', $fieldName)->assertJsonPath('errors.0.code', $errorCode);
})->with([
    'the currency' => [['currency' => 'EUR'], 'currency', 'not_changeable'],
    'the same currency' => [['currency' => 'USD'], 'currency', 'not_changeable'],
    'the locale' => [['locale' => 'fr-FR'], 'locale', 'not_changeable'],
    'the code' => [['code' => 'us'], 'code', 'not_changeable'],
    'the country' => [['country_code' => null], 'country_code', 'not_changeable'],
    'no name' => [['name' => ' '], 'name', 'required'],
    'a long name' => [['name' => str_repeat('a', 256)], 'name', 'too_long'],
    'a negative position' => [['position' => -1], 'position', 'out_of_range'],
    'no default' => [['is_default' => false], 'is_default', 'invalid_value'],
    'text for a switch' => [['is_active' => 'false'], 'is_active', 'invalid_type'],
]);

it('is for admins only, and for markets that exist', function () {
    $this->patchJson(MARKETS_PATH.'/fr', ['name' => 'France'])->assertNotFound();
    expectAdminsOnly('GET', MARKETS_PATH);
    expectAdminsOnly('PATCH', MARKETS_PATH.'/intl');
});
