<?php

declare(strict_types=1);

use App\Enums\LanguageCode;
use App\Models\ShopSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\UserAccount\Models\AdminChange;

uses(RefreshDatabase::class);

const SETTINGS_PATH = '/v1/admin/settings';

beforeEach(function () {
    $this->withHeader('Accept-Language', 'en');
    useAdminSession();
});

it('shows Vietnamese as the first default', function () {
    $this->getJson(SETTINGS_PATH)->assertOk()->assertExactJson([
        'default_language' => 'vi',
        'updated_at' => ShopSetting::query()->sole()->updated_at?->toIso8601ZuluString(),
    ]);
});

it('changes the default language everywhere, and records it', function () {
    ProductItem::factory()->create();
    $this->patchJson(SETTINGS_PATH, ['default_language' => 'en'])->assertOk()->assertJsonPath('default_language', 'en');

    expect(readLastChange())->toBe(['settings.updated', ['default_language' => ['old' => 'vi', 'new' => 'en']]]);
    $this->getJson('/v1/languages')->assertJsonPath('items.0.code', 'en')->assertJsonPath('items.0.is_default', true)->assertJsonPath('items.1.is_default', false);
    $this->getJson('/v1/products', ['Accept-Language' => 'fr'])->assertHeader('Content-Language', 'en');
    $this->getJson('/v1/products', ['Accept-Language' => 'vi'])->assertHeader('Content-Language', 'vi');

    $this->patchJson(SETTINGS_PATH, ['default_language' => 'en'])->assertOk();
    expect(AdminChange::query()->count())->toBe(1);
});

it('counts the names that are missing, and changes nothing', function () {
    $categoryId = ProductCategory::factory()->create(['name' => ['vi' => 'Sách']])->id;
    ProductItem::factory()->count(2)->create(['name' => ['vi' => 'Loa'], 'category_id' => $categoryId]);
    ProductItem::factory()->create(['name' => ['vi' => 'Ẩn'], 'is_active' => false, 'category_id' => $categoryId]);
    ProductItem::factory()->create(['name' => ['vi' => 'Xóa'], 'category_id' => $categoryId])->delete();

    $this->patchJson(SETTINGS_PATH, ['default_language' => 'en'])->assertConflict()->assertJsonPath('code', 'names_missing')->assertJsonPath('errors', [
        ['field' => 'products', 'code' => 'missing_name', 'message' => '2 active products have no English name.'],
        ['field' => 'categories', 'code' => 'missing_name', 'message' => '1 category has no English name.'],
    ]);
    expect(ShopSetting::query()->sole()->default_language)->toBe(LanguageCode::Vietnamese);
    $this->getJson('/v1/admin/products?filter[missing_language]=en&filter[is_active]=true')->assertJsonCount(2, 'items');
    $this->getJson('/v1/admin/products?filter[missing_language]=vi')->assertJsonCount(0, 'items');
    $this->getJson('/v1/admin/products?filter[missing_language]=vi,en')->assertJsonCount(3, 'items');
    $this->getJson('/v1/admin/categories?filter[missing_language]=en')->assertJsonCount(1, 'items');
    $this->getJson('/v1/admin/categories?filter[missing_language]=fr')->assertBadRequest();
});

it('needs names in the new default language from then on', function () {
    $hiddenProduct = ProductItem::factory()->create(['name' => ['vi' => 'Ẩn'], 'is_active' => false]);
    $this->patchJson(SETTINGS_PATH, ['default_language' => 'en'])->assertOk();

    $bodyMap = ['category_id' => $hiddenProduct->category_id, 'sku' => 'NEW-1', 'price' => 1, 'currency' => 'VND', 'stock_quantity' => 1];
    $this->postJson('/v1/admin/products', [...$bodyMap, 'name' => ['vi' => 'Loa']])->assertUnprocessable()->assertJsonPath('errors.0.code', 'missing_default_language');
    $this->postJson('/v1/admin/products', [...$bodyMap, 'name' => ['en' => 'Speaker']])->assertCreated()->assertJsonPath('name', ['en' => 'Speaker']);

    $hiddenPath = "/v1/admin/products/{$hiddenProduct->id}";
    $this->patchJson($hiddenPath, ['price' => 5])->assertOk();
    $this->patchJson($hiddenPath, ['is_active' => true])->assertUnprocessable()->assertJsonPath('errors.0.field', 'name')->assertJsonPath('errors.0.code', 'missing_default_language');
    $this->patchJson($hiddenPath, ['is_active' => true, 'name' => ['en' => 'Shown']])->assertOk();
});

it('sorts by any language that a name has', function () {
    foreach (['b' => ['vi' => 'B'], 'a' => ['en' => 'A'], 'c' => ['vi' => 'C', 'en' => 'Z']] as $skuText => $nameMap) {
        ProductItem::factory()->create(['sku' => $skuText, 'name' => $nameMap, 'is_active' => false]);
    }

    expect($this->getJson('/v1/admin/products?sort=name', ['Accept-Language' => 'vi'])->json('items.*.sku'))->toBe(['a', 'b', 'c']);
});

it('refuses other languages', function (mixed $languageValue, string $errorCode) {
    $this->patchJson(SETTINGS_PATH, ['default_language' => $languageValue])->assertUnprocessable()->assertJsonPath('errors.0.code', $errorCode);
})->with([['fr', 'not_supported'], ['', 'required'], [5, 'not_supported']]);

it('is for admins only', function () {
    expectAdminsOnly('GET', SETTINGS_PATH);
    expectAdminsOnly('PATCH', SETTINGS_PATH);
});
