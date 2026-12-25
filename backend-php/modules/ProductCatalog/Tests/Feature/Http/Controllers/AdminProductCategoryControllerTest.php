<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Accept-Language', 'en');
    $this->actingAs(UserAccount::factory()->asAdmin()->create(), 'sanctum');
});

it('is for admins only', function (string $httpMethod, string $urlPath) {
    $this->actingAs(UserAccount::factory()->create(), 'sanctum')->json($httpMethod, $urlPath)
        ->assertForbidden()->assertJsonPath('code', 'forbidden');

    $this->app['auth']->forgetGuards();
    $this->json($httpMethod, $urlPath)->assertUnauthorized()->assertJsonPath('code', 'unauthenticated');
})->with([
    ['GET', '/v1/admin/categories'],
    ['POST', '/v1/admin/categories'],
    ['PATCH', '/v1/admin/categories/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f'],
    ['DELETE', '/v1/admin/categories/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f'],
]);

it('lists categories with search, sort by name and a total', function () {
    ProductCategory::factory()->create(['slug' => 'dien-thoai', 'name' => ['vi' => 'Điện thoại', 'en' => 'Phones']]);
    ProductCategory::factory()->create(['slug' => 'am-thanh', 'name' => ['vi' => 'Âm thanh', 'en' => 'Audio']]);

    $this->getJson('/v1/admin/categories?sort=name&include_total=true')
        ->assertOk()
        ->assertJsonPath('items.*.slug', ['am-thanh', 'dien-thoai'])
        ->assertJsonPath('total_count', 2);
    $this->getJson('/v1/admin/categories?q=phone')->assertJsonPath('items.*.slug', ['dien-thoai']);
    $this->getJson('/v1/admin/categories?q=am-th')->assertJsonPath('items.*.slug', ['am-thanh']);
});

describe('POST /v1/admin/categories', function () {
    it('creates a category', function () {
        $categoryJson = $this->postJson('/v1/admin/categories', [
            'slug' => 'dien-thoai',
            'name' => ['vi' => 'Điện thoại', 'en' => 'Phones'],
            'parent_id' => null,
            'position' => 1,
        ])->assertCreated()->assertJsonPath('name.vi', 'Điện thoại')->assertJsonPath('position', 1)->json();

        $this->getJson("/v1/categories/{$categoryJson['id']}")->assertOk()->assertExactJson($categoryJson);
    });

    it('needs only a slug and a Vietnamese name', function () {
        $this->postJson('/v1/admin/categories', ['slug' => 'loa', 'name' => ['vi' => 'Loa']])
            ->assertCreated()
            ->assertJsonPath('name', ['vi' => 'Loa'])
            ->assertJsonPath('parent_id', null)
            ->assertJsonPath('position', 0);
    });

    it('names each wrong field', function (array $overrideMap, string $fieldPath, string $errorCode) {
        ProductCategory::factory()->create(['slug' => 'taken']);

        $this->postJson('/v1/admin/categories', ['slug' => 'loa', 'name' => ['vi' => 'Loa'], ...$overrideMap])
            ->assertUnprocessable()
            ->assertJsonCount(1, 'errors')
            ->assertJsonPath('errors.0.field', $fieldPath)
            ->assertJsonPath('errors.0.code', $errorCode);
    })->with([
        'no slug' => [['slug' => null], 'slug', 'required'],
        'slug with spaces' => [['slug' => 'Dien Thoai'], 'slug', 'invalid_format'],
        'long slug' => [['slug' => str_repeat('a', 101)], 'slug', 'too_long'],
        'slug in use' => [['slug' => 'taken'], 'slug', 'already_taken'],
        'no name' => [['name' => null], 'name', 'required'],
        'no Vietnamese name' => [['name' => ['en' => 'Speakers']], 'name', 'missing_default_language'],
        'empty Vietnamese name' => [['name' => ['vi' => '', 'en' => 'Speakers']], 'name', 'missing_default_language'],
        'empty English name' => [['name' => ['vi' => 'Loa', 'en' => '']], 'name.en', 'required'],
        'unknown language' => [['name' => ['vi' => 'Loa', 'fr' => 'Enceinte']], 'name', 'invalid_type'],
        'name that is a text' => [['name' => 'Loa'], 'name', 'invalid_type'],
        'negative position' => [['position' => -1], 'position', 'out_of_range'],
        'position too large for the column' => [['position' => 2_147_483_648], 'position', 'out_of_range'],
        'unknown parent' => [['parent_id' => '01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f'], 'parent_id', 'not_found'],
    ]);

    it('refuses a third level', function () {
        $topCategory = ProductCategory::factory()->create();
        $childCategory = ProductCategory::factory()->create(['parent_id' => $topCategory->id]);

        $this->postJson('/v1/admin/categories', ['slug' => 'loa', 'name' => ['vi' => 'Loa'], 'parent_id' => $topCategory->id])->assertCreated();
        $this->postJson('/v1/admin/categories', ['slug' => 'tai-nghe', 'name' => ['vi' => 'Tai nghe'], 'parent_id' => $childCategory->id])
            ->assertUnprocessable()
            ->assertJsonPath('code', 'validation_failed')
            ->assertJsonPath('detail', '1 field is invalid')
            ->assertJsonPath('errors.0.field', 'parent_id')
            ->assertJsonPath('errors.0.code', 'too_deep');
    });
});

describe('PATCH /v1/admin/categories/{category_id}', function () {
    it('changes only the fields and languages sent', function () {
        $productCategory = ProductCategory::factory()->create(['slug' => 'loa', 'name' => ['vi' => 'Loa', 'en' => 'Speaker'], 'position' => 1]);

        $this->patchJson("/v1/admin/categories/{$productCategory->id}", ['position' => 3])
            ->assertOk()->assertJsonPath('position', 3)->assertJsonPath('slug', 'loa');
        $this->patchJson("/v1/admin/categories/{$productCategory->id}", ['name' => ['en' => 'Speakers'], 'slug' => 'loa'])
            ->assertOk()->assertJsonPath('name.en', 'Speakers')->assertJsonPath('name.vi', 'Loa');
    });

    it('moves a category under another and back to the top', function () {
        [$topCategory, $movedCategory] = ProductCategory::factory()->count(2)->create();

        $this->patchJson("/v1/admin/categories/{$movedCategory->id}", ['parent_id' => $topCategory->id])
            ->assertOk()->assertJsonPath('parent_id', $topCategory->id);
        $this->patchJson("/v1/admin/categories/{$movedCategory->id}", ['parent_id' => null])
            ->assertOk()->assertJsonPath('parent_id', null);
    });

    it('refuses a move that would make a third level', function () {
        [$topCategory, $otherCategory] = ProductCategory::factory()->count(2)->create();
        ProductCategory::factory()->create(['parent_id' => $topCategory->id]);

        foreach ([$otherCategory->id, $topCategory->id] as $parentId) {
            $this->patchJson("/v1/admin/categories/{$topCategory->id}", ['parent_id' => $parentId])
                ->assertUnprocessable()->assertJsonPath('errors.0.code', 'too_deep');
        }

        $this->patchJson("/v1/admin/categories/{$otherCategory->id}", ['parent_id' => $otherCategory->id])
            ->assertUnprocessable()->assertJsonPath('errors.0.code', 'too_deep');
    });

    it('answers 404 for an unknown category', function () {
        $this->patchJson('/v1/admin/categories/01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f', ['position' => 1])->assertNotFound();
    });
});

describe('DELETE /v1/admin/categories/{category_id}', function () {
    it('deletes an empty category', function () {
        $productCategory = ProductCategory::factory()->create();

        $this->deleteJson("/v1/admin/categories/{$productCategory->id}")->assertNoContent();
        $this->deleteJson("/v1/admin/categories/{$productCategory->id}")->assertNotFound();
    });

    it('refuses a category with products or children', function () {
        $productCategory = ProductItem::factory()->asInactive()->create()->productCategory;
        $parentCategory = ProductCategory::factory()->create();
        ProductCategory::factory()->create(['parent_id' => $parentCategory->id]);

        foreach ([$productCategory, $parentCategory] as $usedCategory) {
            $this->deleteJson("/v1/admin/categories/{$usedCategory->id}")
                ->assertConflict()
                ->assertJsonPath('code', 'invalid_state')
                ->assertJsonPath('detail', 'The category still has products or child categories.');
            $this->assertModelExists($usedCategory);
        }
    });

    it('deletes a category whose products were all deleted', function () {
        $productItem = ProductItem::factory()->create();
        $categoryId = $productItem->category_id;
        $productItem->delete();

        $this->deleteJson("/v1/admin/categories/{$categoryId}")->assertNoContent();

        expect($productItem->refresh()->category_id)->toBeNull();
    });
});

it('records every change in the change log', function () {
    $categoryId = $this->postJson('/v1/admin/categories', ['slug' => 'dien-tu', 'name' => ['vi' => 'Điện tử']])->assertCreated()->json('id');
    expect(readLastChange()[0])->toBe('category.created')->and(readLastChange()[1]['slug'])->toBe(['old' => null, 'new' => 'dien-tu']);

    $this->patchJson("/v1/admin/categories/{$categoryId}", ['position' => 3])->assertOk();
    expect(readLastChange())->toBe(['category.updated', ['position' => ['old' => 0, 'new' => 3]]]);

    $this->deleteJson("/v1/admin/categories/{$categoryId}")->assertNoContent();
    expect(readLastChange()[0])->toBe('category.deleted');
    $this->assertDatabaseCount('admin_changes', 3);
});
